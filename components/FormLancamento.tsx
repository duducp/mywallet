'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiArrowLeftLine, RiCheckLine } from '@remixicon/react';
import { supabase, buscarLancamentos, completarCompra, brl, type Lancamento } from '@/lib/supabase';
import { calcularCarteira, validarSaldo, EPS } from '@/lib/carteira';
import { guardarCache, lerCache } from '@/lib/cache';
import { hoje, MOEDAS, lerNumero, paraCampo, soNumeros, fmtData, fmtQtd, canonPlataforma, resolverId } from '@/lib/util';
import { useSessao } from '@/lib/useSessao';
import IconeCripto from '@/components/IconeCripto';
import CampoData from '@/components/CampoData';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';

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
    <Input
      label={rotulo}
      hint={auto === k ? 'Calculado automaticamente' : undefined}
      type='text'
      autoComplete='off'
      placeholder={ph}
      value={vals[k]}
      onChange={(v) => editarCampo(k, v)}
    />
  );

  return (
    <div className={modal ? 'w-full' : 'mx-auto flex min-h-[calc(100dvh-56px)] w-full max-w-[560px] flex-col'}>
      <div className='mb-6 flex items-center gap-3'>
        <Button variant='secondary' size='small' iconOnly leadingIcon={RiArrowLeftLine} onClick={fechar} aria-label='Voltar' />
        <h1 className='text-title-3-semibold text-text-primary'>{titulo}</h1>
      </div>

      {erroCarga && (
        <div className='rounded-2xl bg-background-tertiary-error px-4 py-3 text-body-2-regular text-text-error-primary'>{erroCarga}</div>
      )}
      {!erroCarga && (!montado || !carregado) && (
        <p className='text-body-2-regular text-text-tertiary'>Carregando...</p>
      )}

      {!erroCarga && montado && carregado && (
        <>
          <div className='mb-5 flex gap-2'>
            {PASSOS.map((nome, i) => (
              <div
                key={nome}
                className={`flex flex-1 items-center gap-2 border-b-2 pb-2 text-body-2-medium ${i <= passo ? 'border-accent-600 text-text-primary' : 'border-separator-border text-text-tertiary'}`}
              >
                <span className={`grid size-5 place-items-center rounded-full text-caption-1-semibold ${i <= passo ? 'bg-accent-600 text-white' : 'bg-background-tertiary-default'}`}>
                  {i < passo ? <RiCheckLine size={12} /> : i + 1}
                </span>
                <span className='hidden sm:inline'>{nome}</span>
              </div>
            ))}
          </div>

          <div className='rounded-3xl border border-border-button-default bg-background-secondary-default p-6 shadow-card'>
            {passo === 0 && (
              <>
                {!id && (
                  <div className='mb-5 grid grid-cols-3 gap-1 rounded-xl bg-background-tertiary-default p-1'>
                    {(['compra', 'venda', 'ganho'] as const).map((t) => (
                      <button
                        key={t}
                        type='button'
                        onClick={() => mudarTipo(t)}
                        className={`h-8 rounded-lg text-body-2-medium transition ${tipo === t ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-tertiary hover:text-text-primary'}`}
                      >
                        {t === 'compra' ? 'Compra' : t === 'venda' ? 'Venda' : 'Ganho'}
                      </button>
                    ))}
                  </div>
                )}

                {tipo !== 'venda' && (
                  <div className='flex flex-col gap-4'>
                    <Input
                      label='Cripto (símbolo)'
                      value={f.simbolo}
                      onChange={(v) => setF((p) => ({ ...p, simbolo: v }))}
                      placeholder='BTC'
                      autoComplete='off'
                    />
                    <Input
                      label='Plataforma'
                      value={f.plataforma}
                      onChange={(v) => setF((p) => ({ ...p, plataforma: v }))}
                      placeholder='Binance, Mercado Bitcoin...'
                      autoComplete='off'
                    />
                  </div>
                )}

                {tipo === 'venda' && !id && (
                  !dadosProntos ? (
                    <p className='text-body-2-regular text-text-tertiary'>Carregando seus saldos...</p>
                  ) : opcoes.length === 0 ? (
                    <p className='rounded-xl bg-background-tertiary-default px-3 py-2.5 text-body-2-regular text-text-secondary'>
                      Você ainda não tem saldo em nenhum ativo para vender. Registre uma compra primeiro.
                    </p>
                  ) : (
                    <div>
                      <label className='mb-1 block text-body-medium text-text-primary'>Ativo e plataforma</label>
                      <select
                        className='h-9 w-full rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent focus-visible:ring-border-focus-ring'
                        value={selIdx}
                        onChange={(ev) => {
                          const p = opcoes[Number(ev.target.value)];
                          if (p) setF((prev) => ({ ...prev, simbolo: p.simbolo, plataforma: p.plataforma }));
                        }}
                      >
                        <option value={-1}>Selecione...</option>
                        {opcoes.map((p, i) => (
                          <option key={i} value={i}>{p.simbolo} · {p.plataforma} (saldo {fmtQtd(p.saldo)})</option>
                        ))}
                      </select>
                    </div>
                  )
                )}

                {tipo === 'venda' && id && (
                  <div className='flex items-center gap-3'>
                    <IconeCripto simbolo={simboloU} />
                    <div>
                      <div className='text-body-medium text-text-primary'>{ativoConhecido?.nome ?? simboloU}</div>
                      <div className='text-body-2-regular text-text-tertiary'>{simboloU} · {plataformaC}</div>
                    </div>
                  </div>
                )}

                {simboloU && (tipo !== 'venda' || (tipo === 'venda' && !id && posSel)) && (
                  <div className='mt-4 flex items-center gap-3'>
                    <IconeCripto simbolo={simboloU} />
                    <div>
                      <div className='text-body-medium text-text-primary'>{MOEDAS[simboloU]?.nome ?? ativoConhecido?.nome ?? simboloU}</div>
                      <div className='text-body-2-regular text-text-tertiary'>{simboloU}</div>
                    </div>
                  </div>
                )}
              </>
            )}

            {passo === 1 && (
              <>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <div className='sm:col-span-2'>
                    <span className='mb-1 block text-body-medium text-text-primary'>
                      {tipo === 'ganho' ? 'Data do ganho' : `Data da ${tipo}`}
                    </span>
                    <CampoData value={f.data} onChange={(iso) => setF((p) => ({ ...p, data: iso }))} />
                  </div>
                  {campoNum('valor', tipo === 'compra' ? 'Valor investido (R$)' : tipo === 'venda' ? 'Valor recebido (R$)' : 'Valor de aquisição (R$)', '0,00')}
                  {campoNum('quantidade', 'Quantidade', '0,00000000')}
                  {campoNum('cotacao', tipo === 'ganho' ? 'Cotação no recebimento (R$)' : 'Cotação (R$)', '0,00')}
                </div>

                {tipo === 'ganho' && (
                  <Button variant='secondary' size='small' onClick={buscarCotacao} disabled={buscando || !simboloU} className='mt-3'>
                    {buscando ? 'Buscando...' : 'Buscar cotação na data'}
                  </Button>
                )}

                {tipo === 'venda' && (
                  <Button variant='secondary' size='small' onClick={() => editarCampo('quantidade', paraCampo(saldoAtual))} className='mt-3'>
                    Vender tudo ({fmtQtd(saldoAtual)})
                  </Button>
                )}

                <div className='mt-4 rounded-xl bg-background-tertiary-default px-3 py-2.5 text-body-2-regular text-text-secondary'>
                  {tipo === 'venda' && (
                    <div>Saldo atual de {simboloU} na {plataformaC}: <strong className='text-text-primary'>{fmtQtd(saldoAtual)}</strong></div>
                  )}
                  {erroSaldo ? (
                    <div className='text-text-error-primary'>{erroSaldo}</div>
                  ) : calcFinal ? (
                    <div>
                      {`Valor ${brl(calcFinal.valor)} · Quantidade ${fmtQtd(calcFinal.qtd)} · Cotação ${brl(calcFinal.cot)}`}
                      {resultadoVenda != null && (
                        <> · Resultado estimado: <span className={classe(resultadoVenda)}>{brl(resultadoVenda)}</span></>
                      )}
                    </div>
                  ) : (
                    <div>Preencha 2 dos 3 campos (valor, quantidade, cotação): o terceiro é calculado na hora.</div>
                  )}
                </div>
              </>
            )}

            {passo === 2 && (
              <div className='divide-y divide-separator-border overflow-hidden rounded-xl border border-border-button-default'>
                {id && original?.numero && (
                  <div className='flex justify-between gap-3 px-4 py-2.5 text-body-2-regular'>
                    <span className='text-text-tertiary'>Número</span><span className='text-text-primary'>#{original.numero}</span>
                  </div>
                )}
                <div className='flex justify-between gap-3 px-4 py-2.5 text-body-2-regular'>
                  <span className='text-text-tertiary'>Tipo</span>
                  <span className='text-text-primary'>{tipo === 'compra' ? 'Compra' : tipo === 'venda' ? 'Venda' : 'Ganho'}</span>
                </div>
                <div className='flex justify-between gap-3 px-4 py-2.5 text-body-2-regular'>
                  <span className='text-text-tertiary'>Ativo</span><span className='text-text-primary'>{simboloU}</span>
                </div>
                <div className='flex justify-between gap-3 px-4 py-2.5 text-body-2-regular'>
                  <span className='text-text-tertiary'>Plataforma</span><span className='text-text-primary'>{plataformaC}</span>
                </div>
                <div className='flex justify-between gap-3 px-4 py-2.5 text-body-2-regular'>
                  <span className='text-text-tertiary'>Data</span><span className='text-text-primary'>{fmtData(f.data)}</span>
                </div>
                <div className='flex justify-between gap-3 px-4 py-2.5 text-body-2-regular'>
                  <span className='text-text-tertiary'>Quantidade</span><span className='text-text-primary'>{calcFinal ? fmtQtd(calcFinal.qtd) : '-'}</span>
                </div>
                <div className='flex justify-between gap-3 px-4 py-2.5 text-body-2-regular'>
                  <span className='text-text-tertiary'>Cotação</span><span className='text-text-primary'>{calcFinal ? brl(calcFinal.cot) : '-'}</span>
                </div>
                <div className='flex justify-between gap-3 px-4 py-2.5 text-body-2-regular'>
                  <span className='text-text-tertiary'>{tipo === 'compra' ? 'Valor investido' : tipo === 'venda' ? 'Valor recebido' : 'Valor de aquisição'}</span>
                  <span className='text-text-primary'>{calcFinal ? brl(calcFinal.valor) : '-'}</span>
                </div>
                {tipo === 'venda' && resultadoVenda != null && (
                  <div className='flex justify-between gap-3 px-4 py-2.5 text-body-2-regular'>
                    <span className='text-text-tertiary'>Resultado estimado</span>
                    <span className={classe(resultadoVenda)}>{brl(resultadoVenda)}</span>
                  </div>
                )}
              </div>
            )}

            {aviso && (
              <div role='alert' className='mt-4 rounded-lg bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>{aviso}</div>
            )}
          </div>

          <div className={modal ? 'mt-5 flex gap-2' : 'mt-auto flex gap-2 pt-6'}>
            {passo > 0 && (
              <Button variant='secondary' onClick={() => { setAviso(''); setPasso(passo - 1); }}>Voltar</Button>
            )}
            {passo < 2 ? (
              <Button onClick={proximo} className='flex-1'>Próximo</Button>
            ) : (
              <Button onClick={salvar} disabled={salvando} className='flex-1'>
                {salvando ? 'Salvando...' : id ? 'Salvar alterações' : tipo === 'compra' ? 'Salvar compra' : tipo === 'venda' ? 'Salvar venda' : 'Salvar ganho'}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
