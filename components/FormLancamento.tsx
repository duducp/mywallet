'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check } from 'lucide-react';
import { supabase, buscarLancamentos, completarCompra, brl, type Lancamento } from '@/lib/supabase';
import { calcularCarteira, validarSaldo, EPS } from '@/lib/carteira';
import { guardarCache, lerCache } from '@/lib/cache';
import { hoje, MOEDAS, lerNumero, paraCampo, soNumeros, fmtData, fmtQtd, canonPlataforma, resolverId } from '@/lib/util';
import { useSessao } from '@/lib/useSessao';
import IconeCripto from '@/components/IconeCripto';
import CampoData from '@/components/CampoData';

type Tipo = 'compra' | 'venda' | 'ganho';
type Campo = 'valor' | 'quantidade' | 'cotacao';

const CAMPOS: Campo[] = ['valor', 'quantidade', 'cotacao'];
const PASSOS = ['Ativo', 'Valores', 'Revisar'];
const num = lerNumero;
const arred = (n: number, d: number) => Number(n.toFixed(d));
const classe = (v: number | null) => (v == null ? '' : v >= 0 ? 'lucro' : 'prejuizo');
const consulta = () => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null);

type Props = {
  id?: string;
  inicial?: { tipo?: Tipo; simbolo?: string; plataforma?: string };
  onFechar?: () => void;
  onSalvo?: () => void;
  modal?: boolean;
};

export default function FormLancamento({ id, inicial, onFechar, onSalvo, modal = false }: Props) {
  const router = useRouter();
  const pronto = useSessao();
  const fechar = () => { if (onFechar) onFechar(); else router.push('/'); };
  const [montado, setMontado] = useState(false);
  const [tipo, setTipo] = useState<Tipo>(() => {
    if (inicial?.tipo) return inicial.tipo;
    const t = consulta()?.get('tipo');
    return t === 'venda' || t === 'ganho' ? t : 'compra';
  });
  const [f, setF] = useState(() => {
    const q = consulta();
    return {
      simbolo: (inicial?.simbolo ?? q?.get('simbolo') ?? '').toUpperCase(),
      plataforma: inicial?.plataforma ?? q?.get('plataforma') ?? '',
      data: hoje(),
    };
  });
  const [vals, setVals] = useState<Record<Campo, string>>({ valor: '', quantidade: '', cotacao: '' });
  // os dois campos que a pessoa digitou por último; o terceiro é calculado
  const [ordem, setOrdem] = useState<Campo[]>([]);
  const [lancs, setLancs] = useState<Lancamento[]>(() => lerCache()?.lancs ?? []);
  const [dadosProntos, setDadosProntos] = useState(() => !!lerCache());
  const [passo, setPasso] = useState(0);
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [carregado, setCarregado] = useState(!id);
  const [erroCarga, setErroCarga] = useState('');
  const preenchido = useRef(false);

  function aplicar(ls: Lancamento[], fresco: boolean) {
    setLancs(ls);
    setDadosProntos(true);
    if (!id || preenchido.current) return;
    const l = ls.find((x) => x.id === id);
    if (!l) { if (fresco) setErroCarga('Lançamento não encontrado.'); return; }
    preenchido.current = true;
    setTipo(l.tipo);
    setF({ simbolo: l.simbolo, plataforma: l.plataforma, data: l.data });
    setVals({ valor: paraCampo(l.valor), quantidade: paraCampo(l.quantidade), cotacao: paraCampo(l.cotacao) });
    setOrdem(['valor', 'quantidade']);
    setCarregado(true);
  }

  // abre na hora com o que já foi carregado na tela anterior
  useEffect(() => {
    setMontado(true);
    const c = lerCache();
    if (c) aplicar(c.lancs, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // e confirma com os dados atuais em segundo plano
  useEffect(() => {
    if (!pronto) return;
    buscarLancamentos()
      .then((ls) => {
        const c = lerCache();
        if (c) guardarCache(ls, c.cots);
        aplicar(ls, true);
      })
      .catch((e) => setErroCarga((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pronto, id]);

  const set = (k: 'simbolo' | 'plataforma') => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  // Preencheu 2 dos 3 campos: o terceiro é calculado e preenchido na hora.
  function editarCampo(k: Campo, bruto: string) {
    const t = soNumeros(bruto);
    const prox: Record<Campo, string> = { ...vals, [k]: t };
    let ord = ordem.filter((x) => x !== k);
    if (t !== '') ord = [...ord, k];
    ord = ord.slice(-2);
    CAMPOS.forEach((x) => { if (!ord.includes(x)) prox[x] = ''; });
    if (ord.length === 2) {
      const a = CAMPOS.find((x) => !ord.includes(x))!;
      const v = num(prox.valor);
      const q = num(prox.quantidade);
      const c = num(prox.cotacao);
      let r: number | null = null;
      if (a === 'valor' && q != null && c != null) r = q * c;
      if (a === 'quantidade' && v != null && c != null && c > 0) r = v / c;
      if (a === 'cotacao' && v != null && q != null && q > 0) r = v / q;
      prox[a] = r != null && isFinite(r) && r > 0 ? (a === 'valor' ? r.toFixed(2).replace('.', ',') : paraCampo(r)) : '';
    }
    setOrdem(ord);
    setVals(prox);
  }

  const auto: Campo | null = ordem.length === 2 ? (CAMPOS.find((x) => !ordem.includes(x)) ?? null) : null;

  function mudarTipo(t: Tipo) {
    if (t === tipo) return;
    setTipo(t);
    setAviso('');
    setF((p) => ({ ...p, simbolo: '', plataforma: '' }));
    setVals({ valor: '', quantidade: '', cotacao: '' });
    setOrdem([]);
  }

  const existentes = useMemo(() => ({
    ativos: [...new Set(lancs.map((l) => l.simbolo))].sort(),
    plataformas: [...new Set(lancs.map((l) => l.plataforma))].sort(),
  }), [lancs]);
  const original = id ? lancs.find((l) => l.id === id) : undefined;
  // lançamentos sem o que está sendo editado
  const base = useMemo(() => (id ? lancs.filter((l) => l.id !== id) : lancs), [lancs, id]);
  const opcoes = useMemo(() => calcularCarteira(base, []).posicoes.filter((p) => p.saldo > EPS), [base]);

  const simboloU = f.simbolo.trim().toUpperCase();
  const plataformaC = canonPlataforma(f.plataforma, existentes.plataformas);
  const posSel = opcoes.find((p) => p.simbolo === simboloU && p.plataforma === plataformaC);
  const selIdx = opcoes.findIndex((p) => p.simbolo === simboloU && p.plataforma === plataformaC);
  const saldoAtual = posSel?.saldo ?? 0;

  const c = completarCompra(num(vals.valor), num(vals.quantidade), num(vals.cotacao));
  const calcBruto = c && isFinite(c.valor) && isFinite(c.qtd) && isFinite(c.cot)
    ? { valor: arred(c.valor, 2), qtd: arred(c.qtd, 8), cot: arred(c.cot, 8) } : null;
  const calc = calcBruto && calcBruto.valor > 0 && calcBruto.qtd > 0 && calcBruto.cot > 0 ? calcBruto : null;

  const calcFinal = calc;

  const ativoConhecido = lancs.find((l) => l.simbolo === simboloU);

  async function buscarCotacao() {
    if (!simboloU || buscando) return;
    setBuscando(true); setAviso('');
    try {
      const id = await resolverId({ coingecko_id: ativoConhecido?.coingecko_id ?? null, simbolo: simboloU });
      if (!id) throw new Error('Moeda não encontrada na CoinGecko.');
      if (!f.data) throw new Error('Informe a data do ganho primeiro.');
      const [a, m, d] = f.data.split('-');
      const r = await fetch(`/api/coingecko/history?id=${encodeURIComponent(id)}&date=${d}-${m}-${a}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? 'Falha ao buscar a cotação na data.');
      const p = Number(j.preco);
      if (!isFinite(p) || p <= 0) throw new Error('Cotação não encontrada.');
      editarCampo('cotacao', paraCampo(p));
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setBuscando(false);
    }
  }

  const novo: Lancamento | null = calcFinal ? {
    id: id ?? '__novo__', tipo, simbolo: simboloU,
    nome: MOEDAS[simboloU]?.nome ?? ativoConhecido?.nome ?? simboloU,
    coingecko_id: MOEDAS[simboloU]?.id ?? ativoConhecido?.coingecko_id ?? null,
    plataforma: plataformaC, data: f.data, quantidade: calcFinal.qtd, valor: calcFinal.valor, cotacao: calcFinal.cot,
    created_at: original?.created_at ?? new Date().toISOString(),
  } : null;
  const erroSaldo = novo && f.data && simboloU && plataformaC ? validarSaldo(lancs, { novo }) : null;
  const resultadoVenda = novo && tipo === 'venda' && !erroSaldo
    ? (calcularCarteira([...base, novo], []).resultado.get(novo.id) ?? null) : null;

  function proximo() {
    setAviso('');
    if (passo === 0) {
      if (!simboloU || !plataformaC) {
        setAviso(tipo === 'venda' ? 'Escolha o ativo e a plataforma.' : 'Preencha a cripto e a plataforma.'); return;
      }
      if (tipo === 'venda' && !dadosProntos) { setAviso('Aguarde, estou carregando seus saldos.'); return; }
      if (tipo === 'venda' && !id && !posSel) { setAviso('Você não tem saldo desse ativo nessa plataforma.'); return; }
    }
    if (passo === 1) {
      if (!f.data) { setAviso('Informe uma data válida (dd/mm/aaaa).'); return; }
      if (!calcFinal) {
        setAviso('Preencha pelo menos 2: valor, quantidade ou cotação.');
        return;
      }
      if (erroSaldo) { setAviso(erroSaldo); return; }
    }
    setPasso((p) => p + 1);
  }

  async function salvar() {
    setAviso('');
    if (!novo || salvando) { setAviso('Preencha pelo menos 2: valor, quantidade ou cotação.'); return; }
    const msg = validarSaldo(lancs, { novo });
    if (msg) { setAviso(msg); return; }
    const registro = {
      tipo, simbolo: novo.simbolo, nome: novo.nome,
      ...(novo.coingecko_id ? { coingecko_id: novo.coingecko_id } : {}),
      plataforma: novo.plataforma, data: novo.data,
      quantidade: novo.quantidade, valor: novo.valor, cotacao: novo.cotacao,
    };
    setSalvando(true);
    const { error } = id
      ? await supabase.from('lancamentos').update(registro).eq('id', id)
      : await supabase.from('lancamentos').insert(registro);
    if (error) { setAviso(error.message); setSalvando(false); return; }
    if (onSalvo) onSalvo(); else router.push('/');
  }

  const titulo = id
    ? `${tipo === 'venda' ? 'Editar venda' : tipo === 'ganho' ? 'Editar ganho' : 'Editar compra'}${original?.numero ? ' #' + original.numero : ''}`
    : 'Novo lançamento';

  const campoNum = (k: Campo, rotulo: string, ph: string) => (
    <div>
      <label>{rotulo}{auto === k && <span> · calculado</span>}</label>
      <input
        type='text' inputMode='decimal' autoComplete='off' placeholder={ph}
        className={auto === k ? 'calculado' : ''}
        value={vals[k]} onChange={(e) => editarCampo(k, e.target.value)}
      />
    </div>
  );

  return (
    <div className={`pagina${modal ? ' pagina-modal' : ''}`}>
      <div className='pagina-topo'>
        <button className='sec voltar' onClick={fechar} aria-label='Voltar'><ArrowLeft size={18} /></button>
        <h1>{titulo}</h1>
      </div>

      {erroCarga && <div className='card'>{erroCarga}</div>}
      {!erroCarga && (!montado || !carregado) && <div className='sub'>Carregando...</div>}

      {!erroCarga && montado && carregado && (
        <>
          <div className='passos'>
            {PASSOS.map((nome, i) => (
              <div key={nome} className={`passo ${i === passo ? 'atual' : ''} ${i < passo ? 'feito' : ''}`}>
                <span className='bola'>{i < passo ? <Check size={13} /> : i + 1}</span><span className='nome'>{nome}</span>
              </div>
            ))}
          </div>

          <div className='card'>
            {passo === 0 && (
              <>
                {!id && (
                  <div className='alternar cheio'>
                    <button className={tipo === 'compra' ? 'ativo' : ''} onClick={() => mudarTipo('compra')}>Compra</button>
                    <button className={tipo === 'venda' ? 'ativo' : ''} onClick={() => mudarTipo('venda')}>Venda</button>
                    <button className={tipo === 'ganho' ? 'ativo' : ''} onClick={() => mudarTipo('ganho')}>Ganho</button>
                  </div>
                )}

                {tipo !== 'venda' && (
                  <div className='campos'>
                    <div><label>Cripto (símbolo)</label><input list='moedas' value={f.simbolo} onChange={set('simbolo')} placeholder='BTC' autoCapitalize='characters' autoComplete='off' /></div>
                    <div><label>Plataforma</label><input list='plataformas' value={f.plataforma} onChange={set('plataforma')} placeholder='Binance, Mercado Bitcoin...' autoComplete='off' /></div>
                    <datalist id='moedas'>{[...new Set([...Object.keys(MOEDAS), ...existentes.ativos])].map((s) => <option key={s} value={s} />)}</datalist>
                    <datalist id='plataformas'>{existentes.plataformas.map((p) => <option key={p} value={p} />)}</datalist>
                  </div>
                )}

                {tipo === 'venda' && !id && (
                  !dadosProntos
                    ? <div className='previa' style={{ marginTop: 0 }}>Carregando seus saldos...</div>
                    : opcoes.length === 0
                      ? <div className='previa' style={{ marginTop: 0 }}>Você ainda não tem saldo em nenhum ativo para vender. Registre uma compra primeiro.</div>
                      : (
                        <div className='campos'>
                          <div>
                            <label>Ativo e plataforma</label>
                            <select
                              value={selIdx}
                              onChange={(e) => {
                                const p = opcoes[Number(e.target.value)];
                                if (p) setF((prev) => ({ ...prev, simbolo: p.simbolo, plataforma: p.plataforma }));
                              }}
                            >
                              <option value={-1}>Selecione...</option>
                              {opcoes.map((p, i) => (
                                <option key={i} value={i}>{p.simbolo} · {p.plataforma} (saldo {fmtQtd(p.saldo)})</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )
                )}

                {tipo === 'venda' && id && (
                  <div className='ativo-sel' style={{ marginTop: 0 }}>
                    <IconeCripto simbolo={simboloU} />
                    <div>{ativoConhecido?.nome ?? simboloU}<div className='sub'>{simboloU} · {plataformaC}</div></div>
                  </div>
                )}

                {simboloU && (tipo !== 'venda' || (tipo === 'venda' && !id && posSel)) && (
                  <div className='ativo-sel'>
                    <IconeCripto simbolo={simboloU} />
                    <div>{MOEDAS[simboloU]?.nome ?? ativoConhecido?.nome ?? simboloU}<div className='sub'>{simboloU}</div></div>
                  </div>
                )}
              </>
            )}

            {passo === 1 && (
              <>
                <div className='campos dois'>
                  <div>
                    <label>{tipo === 'ganho' ? 'Data do ganho' : `Data da ${tipo}`}</label>
                    <CampoData value={f.data} onChange={(iso) => setF((p) => ({ ...p, data: iso }))} />
                  </div>
                  {campoNum('valor', tipo === 'compra' ? 'Valor investido (R$)' : tipo === 'venda' ? 'Valor recebido (R$)' : 'Valor de aquisição (R$)', '0,00')}
                  {campoNum('quantidade', 'Quantidade', '0,00000000')}
                  {campoNum('cotacao', tipo === 'ganho' ? 'Cotação no recebimento (R$)' : 'Cotação (R$)', '0,00')}
                </div>

                {tipo === 'ganho' && (
                  <div className='linha-botoes'>
                    <button className='sec' onClick={buscarCotacao} disabled={buscando || !simboloU}>
                      {buscando ? 'Buscando...' : 'Buscar cotação na data'}
                    </button>
                  </div>
                )}

                {tipo === 'venda' && (
                  <div className='linha-botoes'>
                    <button className='sec' onClick={() => editarCampo('quantidade', paraCampo(saldoAtual))}>Vender tudo ({fmtQtd(saldoAtual)})</button>
                  </div>
                )}

                <div className='previa'>
                  {tipo === 'venda' && <div>Saldo atual de {simboloU} na {plataformaC}: <strong>{fmtQtd(saldoAtual)}</strong></div>}
                  {erroSaldo
                    ? <div className='prejuizo' style={{ marginTop: tipo === 'venda' ? 4 : 0 }}>{erroSaldo}</div>
                    : calcFinal
                      ? <div style={{ marginTop: tipo === 'venda' ? 4 : 0 }}>
                          {`Valor ${brl(calcFinal.valor)} · Quantidade ${fmtQtd(calcFinal.qtd)} · Cotação ${brl(calcFinal.cot)}`}
                          {resultadoVenda != null && <> · Resultado estimado: <span className={classe(resultadoVenda)}>{brl(resultadoVenda)}</span></>}
                        </div>
                      : <div style={{ marginTop: tipo === 'venda' ? 4 : 0 }}>Preencha 2 dos 3 campos (valor, quantidade, cotação): o terceiro é calculado na hora.</div>}
                </div>
              </>
            )}

            {passo === 2 && (
              <div className='revisao'>
                {id && original?.numero && <div><span>Número</span><span>#{original.numero}</span></div>}
                <div><span>Tipo</span><span>{tipo === 'compra' ? 'Compra' : tipo === 'venda' ? 'Venda' : 'Ganho'}</span></div>
                <div><span>Ativo</span><span>{simboloU}</span></div>
                <div><span>Plataforma</span><span>{plataformaC}</span></div>
                <div><span>Data</span><span>{fmtData(f.data)}</span></div>
                <div><span>Quantidade</span><span>{calcFinal ? fmtQtd(calcFinal.qtd) : '-'}</span></div>
                <div><span>Cotação</span><span>{calcFinal ? brl(calcFinal.cot) : '-'}</span></div>
                <div><span>{tipo === 'compra' ? 'Valor investido' : tipo === 'venda' ? 'Valor recebido' : 'Valor de aquisição'}</span><span>{calcFinal ? brl(calcFinal.valor) : '-'}</span></div>
                {tipo === 'venda' && resultadoVenda != null && (
                  <div><span>Resultado estimado</span><span className={classe(resultadoVenda)}>{brl(resultadoVenda)}</span></div>
                )}
              </div>
            )}

            <div className='aviso'>{aviso}</div>
          </div>

          <div className='rodape-acoes'>
            {passo > 0 && <button className='sec' onClick={() => { setAviso(''); setPasso(passo - 1); }}>Voltar</button>}
            {passo < 2
              ? <button onClick={proximo}>Próximo</button>
              : <button onClick={salvar} disabled={salvando}>{salvando ? 'Salvando...' : id ? 'Salvar alterações' : tipo === 'compra' ? 'Salvar compra' : tipo === 'venda' ? 'Salvar venda' : 'Salvar ganho'}</button>}
          </div>
        </>
      )}
    </div>
  );
}
