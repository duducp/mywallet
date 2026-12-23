'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Lancamento } from '@/lib/carteira';
import { buscarLancamentos, salvarLancamento, temPreco } from '@/lib/lancamentos-data';
import { calcularCarteira, completarCompra, EPS } from '@/lib/carteira';
import { guardarCache, lerCache } from '@/lib/cache';
import { atualizarPrecosEmSegundoPlano } from '@/lib/precos';
import { MOEDAS, lerNumero, paraCampo, soNumeros, canonPlataforma, resolverId } from '@/lib/util';
import { hoje, fmtData } from '@/lib/formato';
import { fetchComSessao } from '@/lib/api';
import { useSessao } from '@/lib/useSessao';
import { brandsFor, opcoesDeMarca } from '@/lib/brands';
import { destinoRetorno } from '@/lib/retorno';
import IconeCripto from '@/components/ui/IconeCripto';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import {
  BillListLinear,
  BuildingsLinear,
  CalendarLinear,
  CartLargeLinear,
  CashOutLinear,
  CheckCircleLinear,
  DollarMinimalisticLinear,
  GiftLinear,
  HashtagLinear,
  InfoCircleLinear,
  RefreshCircleLinear,
  SaleLinear,
  TagPriceLinear,
  WalletLinear,
} from 'solar-icon-set';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { FilterSelect, type FilterOption } from '@/components/ui/filter-select';
import { RotuloCarregando } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { useValores } from '@/lib/privacidade';
import { SelectNativo } from '@/components/ui/select-nativo';
import { AlertaErro } from '@/components/ui/alerta-erro';
import { AcoesFormulario, useAvisoSujo, CampoDataRotulado, LayoutFormulario, LinhaResumo, SkeletonFormulario, TituloSecao } from '@/components/ui/formulario';

type Tipo = 'compra' | 'venda' | 'ganho';
type Campo = 'valor' | 'quantidade' | 'cotacao';

const CAMPOS: Campo[] = ['valor', 'quantidade', 'cotacao'];

// Ícone por campo: ajuda a reconhecer o papel de cada número no formulário.
const CAMPO_ICONES = {
  valor: DollarMinimalisticLinear,
  quantidade: HashtagLinear,
  cotacao: TagPriceLinear,
} as const;

const TIPO_ICONES = {
  compra: CartLargeLinear,
  venda: CashOutLinear,
  ganho: GiftLinear,
} as const;
const num = lerNumero;
const arred = (n: number, d: number) => Number(n.toFixed(d));
const consulta = () => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null);

type Props = {
  id?: string;
  /** Dentro de /nova a página já mostra o cabeçalho com as abas. */
  ocultarCabecalho?: boolean;
  /** Avisa o pai que há dados preenchidos (guarda de saída em /nova). */
  onSujoChange?: (sujo: boolean) => void;
  /** Saída pedida pelo pai (com confirmação); sem ela, navega direto. */
  onSair?: () => void;
};

export default function FormLancamento({ id, ocultarCabecalho = false, onSujoChange, onSair }: Props) {
  const router = useRouter();
  const pronto = useSessao();
  const { mostrar } = useToast();
  const v = useValores();
  const fechar = () => {
    if (onSair) { onSair(); return; }
    router.push(destinoRetorno(consulta()?.get('de') ?? null));
  };
  const [tipo, setTipo] = useState<Tipo>(() => {
    const t = consulta()?.get('tipo');
    return t === 'venda' || t === 'ganho' ? t : 'compra';
  });
  const [f, setF] = useState(() => {
    const q = consulta();
    return {
      simbolo: (q?.get('simbolo') ?? '').toUpperCase(),
      plataforma: q?.get('plataforma') ?? '',
      data: hoje(),
    };
  });
  const [vals, setVals] = useState<Record<Campo, string>>({ valor: '', quantidade: '', cotacao: '' });
  const [taxa, setTaxa] = useState('');
  // os dois campos que a pessoa digitou por último; o terceiro é calculado
  const [ordem, setOrdem] = useState<Campo[]>([]);
  const [lancs, setLancs] = useState<Lancamento[]>(() => lerCache()?.lancs ?? []);
  const [dadosProntos, setDadosProntos] = useState(() => !!lerCache());
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [carregado, setCarregado] = useState(!id);
  const [erroCarga, setErroCarga] = useState('');
  const preenchido = useRef(false);

  // Dados preenchidos que seriam perdidos ao sair (a data padrão não conta).
  const sujo = Boolean(
    f.simbolo.trim() || f.plataforma.trim() || vals.valor || vals.quantidade || vals.cotacao ||
    taxa.trim() || (f.data && f.data !== hoje()),
  );
  useAvisoSujo(sujo, onSujoChange);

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
    setTaxa(l.taxa > 0 ? paraCampo(l.taxa) : '');
    setOrdem(['valor', 'quantidade']);
    setCarregado(true);
  }

  // abre na hora com o que já foi carregado na tela anterior
  useEffect(() => {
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
    setTaxa('');
    setOrdem([]);
  }

  const existentes = useMemo(() => ({
    ativos: [...new Set(lancs.map((l) => l.simbolo))].sort(),
    plataformas: [...new Set(lancs.map((l) => l.plataforma))].sort(),
  }), [lancs]);
  // Listas dos campos: o catálogo conhecido primeiro e, no fim, o que a pessoa
  // já usou (pode incluir um ativo/plataforma fora do catálogo).
  const opcoesAtivos = useMemo<FilterOption[]>(() => {
    const porSimbolo = new Map<string, FilterOption>();
    for (const simbolo of existentes.ativos) {
      porSimbolo.set(simbolo, { value: simbolo, label: simbolo, detail: MOEDAS[simbolo]?.nome, coin: simbolo });
    }
    for (const [simbolo, moeda] of Object.entries(MOEDAS)) {
      if (!porSimbolo.has(simbolo)) {
        porSimbolo.set(simbolo, { value: simbolo, label: simbolo, detail: moeda.nome, coin: simbolo });
      }
    }
    return [...porSimbolo.values()];
  }, [existentes.ativos]);

  const opcoesPlataformas = useMemo<FilterOption[]>(() => {
    // Exchanges primeiro; Nubank, Inter e afins (que também são contas) depois.
    const catalogo = brandsFor('platform');
    const exchanges = catalogo.filter((brand) => brand.contexts.length === 1);
    const compartilhadas = catalogo.filter((brand) => brand.contexts.length > 1);
    return opcoesDeMarca(existentes.plataformas, [...exchanges, ...compartilhadas]);
  }, [existentes.plataformas]);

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

  const taxaNum = num(taxa) ?? 0;
  const taxaFinal = arred(taxaNum, 2);
  const taxaInvalida = taxa.trim() !== '' && num(taxa) == null;
  const taxaPct = calc && calc.valor > 0 ? (taxaFinal / calc.valor) * 100 : null;
  const taxaPctTexto = taxaPct == null ? null : taxaPct > 0 && taxaPct < 0.01 ? '< 0,01%' : `${taxaPct.toFixed(2).replace('.', ',')}%`;
  const totalCompra = calc ? arred(calc.valor + taxaFinal, 2) : null;
  const totalVenda = calc ? arred(calc.valor - taxaFinal, 2) : null;
  const taxaAcimaDoValor = tipo === 'venda' && calc != null && taxaFinal >= calc.valor;

  const ativoConhecido = lancs.find((l) => l.simbolo === simboloU);

  async function buscarCotacao() {
    if (!simboloU || buscando) return;
    setBuscando(true); setAviso('');
    try {
      const id = await resolverId({ coingecko_id: ativoConhecido?.coingecko_id ?? null, simbolo: simboloU });
      if (!id) throw new Error('Moeda não encontrada na CoinGecko.');
      if (!f.data) throw new Error('Informe a data do ganho primeiro.');
      const [a, m, d] = f.data.split('-');
      const r = await fetchComSessao(`/api/coingecko/history?id=${encodeURIComponent(id)}&date=${d}-${m}-${a}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro ?? 'Falha ao buscar a cotação na data.');
      const p = Number(j.preco);
      if (!isFinite(p) || p <= 0) throw new Error('Cotação não encontrada.');
      editarCampo('cotacao', paraCampo(p));
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setBuscando(false);
    }
  }

  const novo: Lancamento | null = calc ? {
    id: id ?? '__novo__', tipo, simbolo: simboloU,
    nome: MOEDAS[simboloU]?.nome ?? ativoConhecido?.nome ?? simboloU,
    coingecko_id: MOEDAS[simboloU]?.id ?? ativoConhecido?.coingecko_id ?? null,
    plataforma: plataformaC, data: f.data, quantidade: calc.qtd, valor: calc.valor, taxa: taxaFinal, cotacao: calc.cot,
    created_at: original?.created_at ?? new Date().toISOString(),
  } : null;
  const resultadoVenda = novo && tipo === 'venda'
    ? (calcularCarteira([...base, novo], []).resultado.get(novo.id) ?? null) : null;

  function validar(): string | null {
    if (!simboloU || !plataformaC) return tipo === 'venda' ? 'Escolha o ativo e a plataforma.' : 'Preencha a cripto e a plataforma.';
    if (tipo === 'venda' && !dadosProntos) return 'Aguarde, estou carregando seus saldos.';
    if (tipo === 'venda' && !id && !posSel) return 'Você não tem saldo desse ativo nessa plataforma.';
    if (!f.data) return 'Informe uma data válida (dd/mm/aaaa).';
    if (!calc) return 'Preencha pelo menos 2: valor, quantidade ou cotação.';
    if (taxaInvalida) return 'Informe uma taxa válida.';
    if (!isFinite(taxaNum) || taxaNum < 0) return 'A taxa não pode ser negativa.';
    if (taxaAcimaDoValor) return 'A taxa não pode ser maior ou igual ao valor da venda.';
    return null;
  }

  async function salvar() {
    setAviso('');
    const erro = validar();
    if (erro) { setAviso(erro); return; }
    if (!novo || salvando) return;
    setSalvando(true);

    // Ativo novo/desconhecido: descobre o id na CoinGecko para o cache global
    // conseguir buscar o preço.
    let coingeckoId = novo.coingecko_id;
    if (!coingeckoId) {
      coingeckoId = await resolverId({ coingecko_id: null, simbolo: novo.simbolo });
    }

    const registro = {
      tipo, simbolo: novo.simbolo, nome: novo.nome,
      ...(coingeckoId ? { coingecko_id: coingeckoId } : {}),
      plataforma: novo.plataforma, data: novo.data,
      quantidade: novo.quantidade, valor: novo.valor, taxa: novo.taxa, cotacao: novo.cotacao,
    };
    try {
      await salvarLancamento(registro, id);
    } catch (e) {
      setAviso((e as Error).message);
      setSalvando(false);
      return;
    }

    // Se ainda não existe preço para esse ativo, dispara a atualização
    // compartilhada (a função inclui o lançamento recém-salvo).
    if (coingeckoId && !(await temPreco(novo.simbolo))) atualizarPrecosEmSegundoPlano();

    mostrar('Lançamento salvo.', 'sucesso');
    router.push('/carteira?aba=cripto');
  }

  const rotuloTotal = tipo === 'compra' ? 'Total pago' : tipo === 'venda' ? 'Total recebido' : 'Valor de aquisição';

  const titulo = id
    ? `${tipo === 'venda' ? 'Editar venda' : tipo === 'ganho' ? 'Editar ganho' : 'Editar compra'}${original?.numero ? ' #' + original.numero : ''}`
    : 'Novo lançamento';

  const campoNum = (k: Campo, rotulo: string, ph: string) => (
    <Input
      label={rotulo}
      leadingIcon={CAMPO_ICONES[k]}
      hint={auto === k ? 'Calculado automaticamente' : undefined}
      type='text'
      inputMode='decimal'
      autoComplete='off'
      placeholder={ph}
      value={vals[k]}
      onChange={(v) => editarCampo(k, v)}
    />
  );

  return (
    <div className='pb-44 lg:pb-4'>
      {ocultarCabecalho ? null : (
        <PageHeader
          titulo={titulo}
          subtitulo={id ? 'Edite os valores e salve' : 'Compra, venda ou ganho em um só lugar'}
          voltar={!!id}
          onVoltar={fechar}
        />
      )}

      {erroCarga ? (
        <AlertaErro className='rounded-2xl px-4 py-3'>{erroCarga}</AlertaErro>
      ) : !carregado ? (
        <SkeletonFormulario />
      ) : (
        <LayoutFormulario>
          <div className='space-y-4'>
            <Surface className='p-5'>
              {!id && (
                <SegmentedControl
                  rotulo='Tipo de lançamento'
                  valor={tipo}
                  onChange={mudarTipo}
                  className='mb-5'
                  expandir
                  opcoes={[
                    { valor: 'compra', rotulo: 'Compra', icone: TIPO_ICONES.compra },
                    { valor: 'venda', rotulo: 'Venda', icone: TIPO_ICONES.venda },
                    { valor: 'ganho', rotulo: 'Ganho', icone: TIPO_ICONES.ganho },
                  ]}
                />
              )}

              {tipo !== 'venda' ? (
                <div className='grid gap-4 sm:grid-cols-2'>
                  <FilterSelect
                    label='Cripto (símbolo)'
                    value={f.simbolo}
                    onChange={(v) => setF((p) => ({ ...p, simbolo: v }))}
                    options={opcoesAtivos}
                    placeholder='BTC'
                  />
                  <FilterSelect
                    label='Plataforma'
                    value={f.plataforma}
                    onChange={(v) => setF((p) => ({ ...p, plataforma: v }))}
                    options={opcoesPlataformas}
                    placeholder='Binance'
                  />
                </div>
              ) : !id ? (
                dadosProntos ? (
                  opcoes.length === 0 ? (
                    <p className='rounded-xl bg-background-tertiary-default px-3 py-2.5 text-body-2-regular text-text-secondary'>
                      Você ainda não tem saldo em nenhum ativo para vender. Registre uma compra primeiro.
                    </p>
                  ) : (
                    <div>
                      <label className='mb-1 block text-body-2-medium text-text-secondary'>Ativo e plataforma</label>
                      <SelectNativo
                        value={selIdx}
                        onChange={(ev) => {
                          const p = opcoes[Number(ev.target.value)];
                          if (p) setF((prev) => ({ ...prev, simbolo: p.simbolo, plataforma: p.plataforma }));
                        }}
                      >
                        <option value={-1}>Selecione...</option>
                        {opcoes.map((p, i) => (
                          <option key={i} value={i}>{p.simbolo} · {p.plataforma} (saldo {v.qtd(p.saldo)})</option>
                        ))}
                      </SelectNativo>
                    </div>
                  )
                ) : (
                  <p className='text-body-2-regular text-text-tertiary'>Carregando seus saldos...</p>
                )
              ) : (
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
            </Surface>

            <Surface className='p-5'>
              <TituloSecao icone={DollarMinimalisticLinear}>Valores</TituloSecao>
              <div className='mt-4 grid gap-4 sm:grid-cols-2'>
                <CampoDataRotulado
                  className='sm:col-span-2'
                  rotulo={tipo === 'ganho' ? 'Data do ganho' : `Data da ${tipo}`}
                  value={f.data}
                  onChange={(iso) => setF((p) => ({ ...p, data: iso }))}
                />
                {campoNum('valor', tipo === 'compra' ? 'Valor da operação (R$) — sem taxa' : tipo === 'venda' ? 'Valor bruto da venda (R$) — sem taxa' : 'Valor de aquisição (R$)', '0,00')}
                {campoNum('quantidade', 'Quantidade', '0,00000000')}
                {campoNum('cotacao', tipo === 'ganho' ? 'Cotação no recebimento (R$)' : 'Cotação (R$)', '0,00')}
                {tipo !== 'ganho' ? (
                  <Input
                    label='Taxa (R$)'
                    leadingIcon={SaleLinear}
                    type='text'
                    inputMode='decimal'
                    autoComplete='off'
                    value={taxa}
                    onChange={(v) => setTaxa(soNumeros(v))}
                    placeholder='0,00'
                    isInvalid={taxaInvalida || taxaAcimaDoValor}
                    errorMessage={taxaInvalida ? 'Informe uma taxa válida.' : taxaAcimaDoValor ? 'A taxa não pode ser maior ou igual ao valor da venda.' : undefined}
                    hint={taxaPctTexto != null && taxaFinal > 0 ? `Taxa cobrada pela corretora. ≈ ${taxaPctTexto} do valor.` : 'Taxa cobrada pela corretora. Deixe vazio se não houver.'}
                  />
                ) : null}
              </div>

              {tipo === 'ganho' && (
                <Button variant='secondary' size='small' leadingIcon={RefreshCircleLinear} onClick={buscarCotacao} disabled={buscando || !simboloU} className='mt-3'>
                  <RotuloCarregando carregando={buscando} texto='Buscando'>Buscar cotação na data</RotuloCarregando>
                </Button>
              )}
              {tipo === 'venda' && (
                <Button variant='secondary' size='small' leadingIcon={CashOutLinear} onClick={() => editarCampo('quantidade', paraCampo(saldoAtual))} className='mt-3'>
                  Vender tudo ({v.qtd(saldoAtual)})
                </Button>
              )}

              <p className='mt-4 flex items-start gap-2 rounded-xl bg-background-tertiary-default px-3 py-2.5 text-body-2-regular text-text-secondary'>
                <InfoCircleLinear className='mt-0.5 size-4 shrink-0 text-foreground-icon-tertiary' aria-hidden />
                Preencha 2 dos 3 campos: o terceiro é calculado na hora.
              </p>

              {aviso && <AlertaErro className='mt-4'>{aviso}</AlertaErro>}
            </Surface>
          </div>

          <Surface className='p-5 lg:sticky lg:top-6'>
            <TituloSecao icone={BillListLinear}>Resumo</TituloSecao>
            <div className='mt-4 space-y-3'>
              <LinhaResumo icone={WalletLinear} rotulo='Ativo'>{simboloU || '-'}</LinhaResumo>
              <LinhaResumo icone={BuildingsLinear} rotulo='Plataforma'>{plataformaC || '-'}</LinhaResumo>
              <LinhaResumo icone={CalendarLinear} rotulo='Data'>{fmtData(f.data)}</LinhaResumo>
              {tipo === 'venda' && (
                <LinhaResumo icone={WalletLinear} rotulo='Saldo atual' className='tabular-nums'><Valor tipo='qtd' valor={saldoAtual} /></LinhaResumo>
              )}
              {tipo !== 'ganho' && taxaFinal > 0 ? (
                <LinhaResumo icone={SaleLinear} rotulo='Taxa' className='tabular-nums'><Valor tipo='brl' valor={taxaFinal} /></LinhaResumo>
              ) : null}
              <div className='border-t border-separator-border pt-3'>
                <Stat
                  rotulo={rotuloTotal}
                  valor={<span className='tabular-nums'>{tipo === 'compra' ? (totalCompra != null ? <Valor tipo='brl' valor={totalCompra} /> : '-') : tipo === 'venda' ? (!taxaAcimaDoValor && totalVenda != null ? <Valor tipo='brl' valor={totalVenda} /> : '-') : (calc ? <Valor tipo='brl' valor={calc.valor} /> : '-')}</span>}
                />
              </div>
              <div className='grid grid-cols-2 gap-3'>
                <Stat rotulo='Quantidade' valor={calc ? <Valor tipo='qtd' valor={calc.qtd} /> : '-'} />
                <Stat rotulo='Cotação' valor={calc ? v.brlMercado(calc.cot) : '-'} />
              </div>
              {tipo === 'venda' && !taxaAcimaDoValor && resultadoVenda != null && (
                <div className='flex items-center justify-between border-t border-separator-border pt-3'>
                  <span className='text-body-2-regular text-text-tertiary'>Resultado estimado</span>
                  <Money valor={resultadoVenda} className='text-body-medium' />
                </div>
              )}
            </div>

            <AcoesFormulario
              salvando={salvando}
              iconeSalvar={CheckCircleLinear}
              rotuloSalvar={id ? 'Salvar alterações' : tipo === 'compra' ? 'Salvar compra' : tipo === 'venda' ? 'Salvar venda' : 'Salvar ganho'}
              onSalvar={salvar}
              onCancelar={fechar}
              rotuloTotal={rotuloTotal}
              total={<>{tipo === 'compra' ? (totalCompra != null ? <Valor tipo='brl' valor={totalCompra} /> : '—') : tipo === 'venda' ? (!taxaAcimaDoValor && totalVenda != null ? <Valor tipo='brl' valor={totalVenda} /> : '—') : (calc ? <Valor tipo='brl' valor={calc.valor} /> : '—')}</>}
            />
          </Surface>
        </LayoutFormulario>
      )}
    </div>
  );
}
