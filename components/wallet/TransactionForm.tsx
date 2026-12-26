'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Transaction } from '@/lib/wallet';
import { fetchTransactions, saveTransaction, hasPrice } from '@/lib/transactions-data';
import { calculateWallet, completePurchase, EPS } from '@/lib/wallet';
import { saveCache, readCache } from '@/lib/cache';
import { updatePricesInBackground } from '@/lib/prices';
import { COINS, parseNumber, toFieldValue, onlyNumbers, canonicalPlatform, resolveId } from '@/lib/util';
import { today, fmtDate } from '@/lib/format';
import { fetchComSessao } from '@/lib/api';
import { useSession } from '@/lib/useSession';
import { brandsFor, brandOptions } from '@/lib/brands';
import { returnDestination } from '@/lib/return-to';
import CryptoIcon from '@/components/ui/CryptoIcon';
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
import { MaskedValue } from '@/components/ui/masked-value';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { FilterSelect, type FilterOption } from '@/components/ui/filter-select';
import { LoadingLabel } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { useValues } from '@/lib/privacy';
import { NativeSelect } from '@/components/ui/native-select';
import { ErrorAlert } from '@/components/ui/error-alert';
import { FormActions, useDirtyNotice, LabeledDateField, FormLayout, SummaryLine, FormSkeleton, SectionTitle } from '@/components/ui/form-layout';

type Kind = 'compra' | 'venda' | 'ganho';
type Field = 'valor' | 'quantidade' | 'cotacao';

const FIELDS: Field[] = ['valor', 'quantidade', 'cotacao'];

// Ícone por campo: ajuda a reconhecer o papel de cada número no formulário.
const FIELD_ICONS = {
  valor: DollarMinimalisticLinear,
  quantidade: HashtagLinear,
  cotacao: TagPriceLinear,
} as const;

const KIND_ICONS = {
  compra: CartLargeLinear,
  venda: CashOutLinear,
  ganho: GiftLinear,
} as const;
const num = parseNumber;
const rounded = (n: number, d: number) => Number(n.toFixed(d));
const queryString = () => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null);

type Props = {
  id?: string;
  /** Dentro de /nova a página já mostra o cabeçalho com as abas. */
  hideHeader?: boolean;
  /** Avisa o pai que há dados preenchidos (guarda de saída em /nova). */
  onDirtyChange?: (dirty: boolean) => void;
  /** Saída pedida pelo pai (com confirmação); sem ela, navega direto. */
  onExit?: () => void;
};

export default function TransactionForm({ id, hideHeader = false, onDirtyChange, onExit }: Props) {
  const router = useRouter();
  const ready = useSession();
  const { show } = useToast();
  const v = useValues();
  const close = () => {
    if (onExit) { onExit(); return; }
    router.push(returnDestination(queryString()?.get('from') ?? null));
  };
  const [kind, setTipo] = useState<Kind>(() => {
    const t = queryString()?.get('type');
    return t === 'sale' ? 'venda' : t === 'gain' ? 'ganho' : 'compra';
  });
  const [f, setF] = useState(() => {
    const q = queryString();
    return {
      symbol: (q?.get('symbol') ?? '').toUpperCase(),
      platform: q?.get('platform') ?? '',
      date: today(),
    };
  });
  const [vals, setVals] = useState<Record<Field, string>>({ valor: '', quantidade: '', cotacao: '' });
  const [fee, setTaxa] = useState('');
  // os dois campos que a pessoa digitou por último; o terceiro é calculado
  const [order, setOrdem] = useState<Field[]>([]);
  const [transactions, setLancs] = useState<Transaction[]>(() => readCache()?.transactions ?? []);
  const [dataReady, setDadosProntos] = useState(() => !!readCache());
  const [notice, setAviso] = useState('');
  const [saving, setSalvando] = useState(false);
  const [searching, setBuscando] = useState(false);
  const [loaded, setCarregado] = useState(!id);
  const [loadError, setErroCarga] = useState('');
  const filled = useRef(false);

  // Dados preenchidos que seriam perdidos ao sair (a data padrão não conta).
  const dirty = Boolean(
    f.symbol.trim() || f.platform.trim() || vals.valor || vals.quantidade || vals.cotacao ||
    fee.trim() || (f.date && f.date !== today()),
  );
  useDirtyNotice(dirty, onDirtyChange);

  function apply(ls: Transaction[], fresh: boolean) {
    setLancs(ls);
    setDadosProntos(true);
    if (!id || filled.current) return;
    const l = ls.find((x) => x.id === id);
    if (!l) { if (fresh) setErroCarga('Lançamento não encontrado.'); return; }
    filled.current = true;
    setTipo(l.tipo);
    setF({ symbol: l.simbolo, platform: l.plataforma, date: l.data });
    setVals({ valor: toFieldValue(l.valor), quantidade: toFieldValue(l.quantidade), cotacao: toFieldValue(l.cotacao) });
    setTaxa(l.taxa > 0 ? toFieldValue(l.taxa) : '');
    setOrdem(['valor', 'quantidade']);
    setCarregado(true);
  }

  // abre na hora com o que já foi carregado na tela anterior
  useEffect(() => {
    const c = readCache();
    if (c) apply(c.transactions, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // e confirma com os dados atuais em segundo plano
  useEffect(() => {
    if (!ready) return;
    fetchTransactions()
      .then((ls) => {
        const c = readCache();
        if (c) saveCache(ls, c.quotes);
        apply(ls, true);
      })
      .catch((e) => setErroCarga((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, id]);

  // Preencheu 2 dos 3 campos: o terceiro é calculado e preenchido na hora.
  function editField(k: Field, raw: string) {
    const t = onlyNumbers(raw);
    const upcoming: Record<Field, string> = { ...vals, [k]: t };
    let ord = order.filter((x) => x !== k);
    if (t !== '') ord = [...ord, k];
    ord = ord.slice(-2);
    FIELDS.forEach((x) => { if (!ord.includes(x)) upcoming[x] = ''; });
    if (ord.length === 2) {
      const a = FIELDS.find((x) => !ord.includes(x))!;
      const v = num(upcoming.valor);
      const q = num(upcoming.quantidade);
      const c = num(upcoming.cotacao);
      let r: number | null = null;
      if (a === 'valor' && q != null && c != null) r = q * c;
      if (a === 'quantidade' && v != null && c != null && c > 0) r = v / c;
      if (a === 'cotacao' && v != null && q != null && q > 0) r = v / q;
      upcoming[a] = r != null && isFinite(r) && r > 0 ? (a === 'valor' ? r.toFixed(2).replace('.', ',') : toFieldValue(r)) : '';
    }
    setOrdem(ord);
    setVals(upcoming);
  }

  const auto: Field | null = order.length === 2 ? (FIELDS.find((x) => !order.includes(x)) ?? null) : null;

  function changeKind(t: Kind) {
    if (t === kind) return;
    setTipo(t);
    setAviso('');
    setF((p) => ({ ...p, symbol: '', platform: '' }));
    setVals({ valor: '', quantidade: '', cotacao: '' });
    setTaxa('');
    setOrdem([]);
  }

  const existingValues = useMemo(() => ({
    assets: [...new Set(transactions.map((l) => l.simbolo))].sort(),
    platforms: [...new Set(transactions.map((l) => l.plataforma))].sort(),
  }), [transactions]);
  // Listas dos campos: o catálogo conhecido primeiro e, no fim, o que a pessoa
  // já usou (pode incluir um ativo/plataforma fora do catálogo).
  const assetOptions = useMemo<FilterOption[]>(() => {
    const bySymbol = new Map<string, FilterOption>();
    for (const symbol of existingValues.assets) {
      bySymbol.set(symbol, { value: symbol, label: symbol, detail: COINS[symbol]?.name, coin: symbol });
    }
    for (const [symbol, coinInfo] of Object.entries(COINS)) {
      if (!bySymbol.has(symbol)) {
        bySymbol.set(symbol, { value: symbol, label: symbol, detail: coinInfo.name, coin: symbol });
      }
    }
    return [...bySymbol.values()];
  }, [existingValues.assets]);

  const platformOptions = useMemo<FilterOption[]>(() => {
    // Exchanges primeiro; Nubank, Inter e afins (que também são contas) depois.
    const catalog = brandsFor('platform');
    const exchanges = catalog.filter((brand) => brand.contexts.length === 1);
    const sharedBrands = catalog.filter((brand) => brand.contexts.length > 1);
    return brandOptions(existingValues.platforms, [...exchanges, ...sharedBrands]);
  }, [existingValues.platforms]);

  const original = id ? transactions.find((l) => l.id === id) : undefined;
  // lançamentos sem o que está sendo editado
  const base = useMemo(() => (id ? transactions.filter((l) => l.id !== id) : transactions), [transactions, id]);
  const options = useMemo(() => calculateWallet(base, []).positions.filter((p) => p.balance > EPS), [base]);

  const upperSymbol = f.symbol.trim().toUpperCase();
  const canonicalPlatformName = canonicalPlatform(f.platform, existingValues.platforms);
  const selectedPosition = options.find((p) => p.symbol === upperSymbol && p.platform === canonicalPlatformName);
  const selIdx = options.findIndex((p) => p.symbol === upperSymbol && p.platform === canonicalPlatformName);
  const currentBalance = selectedPosition?.balance ?? 0;

  const c = completePurchase(num(vals.valor), num(vals.quantidade), num(vals.cotacao));
  const rawCalc = c && isFinite(c.valor) && isFinite(c.qty) && isFinite(c.quote)
    ? { valor: rounded(c.valor, 2), qty: rounded(c.qty, 8), quote: rounded(c.quote, 8) } : null;
  const calc = rawCalc && rawCalc.valor > 0 && rawCalc.qty > 0 && rawCalc.quote > 0 ? rawCalc : null;

  const feeNumber = num(fee) ?? 0;
  const finalFee = rounded(feeNumber, 2);
  const invalidFee = fee.trim() !== '' && num(fee) == null;
  const feePct = calc && calc.valor > 0 ? (finalFee / calc.valor) * 100 : null;
  const feePctText = feePct == null ? null : feePct > 0 && feePct < 0.01 ? '< 0,01%' : `${feePct.toFixed(2).replace('.', ',')}%`;
  const purchaseTotal = calc ? rounded(calc.valor + finalFee, 2) : null;
  const saleTotal = calc ? rounded(calc.valor - finalFee, 2) : null;
  const feeAboveValue = kind === 'venda' && calc != null && finalFee >= calc.valor;

  const knownAsset = transactions.find((l) => l.simbolo === upperSymbol);

  async function fetchQuote() {
    if (!upperSymbol || searching) return;
    setBuscando(true); setAviso('');
    try {
      const id = await resolveId({ coingecko_id: knownAsset?.coingecko_id ?? null, symbol: upperSymbol });
      if (!id) throw new Error('Moeda não encontrada na CoinGecko.');
      if (!f.date) throw new Error('Informe a data do ganho primeiro.');
      const [a, m, d] = f.date.split('-');
      const r = await fetchComSessao(`/api/coingecko/history?id=${encodeURIComponent(id)}&date=${d}-${m}-${a}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro ?? 'Falha ao buscar a cotação na data.');
      const p = Number(j.preco);
      if (!isFinite(p) || p <= 0) throw new Error('Cotação não encontrada.');
      editField('cotacao', toFieldValue(p));
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setBuscando(false);
    }
  }

  const next: Transaction | null = calc ? {
    id: id ?? '__novo__', tipo: kind, simbolo: upperSymbol,
    nome: COINS[upperSymbol]?.name ?? knownAsset?.nome ?? upperSymbol,
    coingecko_id: COINS[upperSymbol]?.id ?? knownAsset?.coingecko_id ?? null,
    plataforma: canonicalPlatformName, data: f.date, quantidade: calc.qty, valor: calc.valor, taxa: finalFee, cotacao: calc.quote,
    created_at: original?.created_at ?? new Date().toISOString(),
  } : null;
  const saleResult = next && kind === 'venda'
    ? (calculateWallet([...base, next], []).result.get(next.id) ?? null) : null;

  function validate(): string | null {
    if (!upperSymbol || !canonicalPlatformName) return kind === 'venda' ? 'Escolha o ativo e a plataforma.' : 'Preencha a cripto e a plataforma.';
    if (kind === 'venda' && !dataReady) return 'Aguarde, estou carregando seus saldos.';
    if (kind === 'venda' && !id && !selectedPosition) return 'Você não tem saldo desse ativo nessa plataforma.';
    if (!f.date) return 'Informe uma data válida (dd/mm/aaaa).';
    if (!calc) return 'Preencha pelo menos 2: valor, quantidade ou cotação.';
    if (invalidFee) return 'Informe uma taxa válida.';
    if (!isFinite(feeNumber) || feeNumber < 0) return 'A taxa não pode ser negativa.';
    if (feeAboveValue) return 'A taxa não pode ser maior ou igual ao valor da venda.';
    return null;
  }

  async function save() {
    setAviso('');
    const error = validate();
    if (error) { setAviso(error); return; }
    if (!next || saving) return;
    setSalvando(true);

    // Ativo novo/desconhecido: descobre o id na CoinGecko para o cache global
    // conseguir buscar o preço.
    let coingeckoId = next.coingecko_id;
    if (!coingeckoId) {
      coingeckoId = await resolveId({ coingecko_id: null, symbol: next.simbolo });
    }

    const record = {
      tipo: kind, simbolo: next.simbolo, nome: next.nome,
      ...(coingeckoId ? { coingecko_id: coingeckoId } : {}),
      plataforma: next.plataforma, data: next.data,
      quantidade: next.quantidade, valor: next.valor, taxa: next.taxa, cotacao: next.cotacao,
    };
    try {
      await saveTransaction(record, id);
    } catch (e) {
      setAviso((e as Error).message);
      setSalvando(false);
      return;
    }

    // Se ainda não existe preço para esse ativo, dispara a atualização
    // compartilhada (a função inclui o lançamento recém-salvo).
    if (coingeckoId && !(await hasPrice(next.simbolo))) updatePricesInBackground();

    show('Lançamento salvo.', 'sucesso');
    router.push('/wallet?tab=crypto&section=transactions');
  }

  const totalLabel = kind === 'compra' ? 'Total pago' : kind === 'venda' ? 'Total recebido' : 'Valor de aquisição';

  const title = id
    ? `${kind === 'venda' ? 'Editar venda' : kind === 'ganho' ? 'Editar ganho' : 'Editar compra'}${original?.numero ? ' #' + original.numero : ''}`
    : 'Novo lançamento';

  const numberField = (k: Field, label: string, ph: string) => (
    <Input
      label={label}
      leadingIcon={FIELD_ICONS[k]}
      hint={auto === k ? 'Calculado automaticamente' : undefined}
      type='text'
      inputMode='decimal'
      autoComplete='off'
      placeholder={ph}
      value={vals[k]}
      onChange={(v) => editField(k, v)}
    />
  );

  return (
    <div className='pb-44 lg:pb-4'>
      {hideHeader ? null : (
        <PageHeader
          title={title}
          subtitle={id ? 'Edite os valores e salve' : 'Compra, venda ou ganho em um só lugar'}
          back={!!id}
          onBack={close}
        />
      )}

      {loadError ? (
        <ErrorAlert className='rounded-2xl px-4 py-3'>{loadError}</ErrorAlert>
      ) : !loaded ? (
        <FormSkeleton />
      ) : (
        <FormLayout>
          <div className='space-y-4'>
            <Surface className='p-5'>
              {!id && (
                <SegmentedControl
                  label='Tipo de lançamento'
                  value={kind}
                  onChange={changeKind}
                  className='mb-5'
                  expand
                  options={[
                    { value: 'compra', label: 'Compra', icon: KIND_ICONS.compra },
                    { value: 'venda', label: 'Venda', icon: KIND_ICONS.venda },
                    { value: 'ganho', label: 'Ganho', icon: KIND_ICONS.ganho },
                  ]}
                />
              )}

              {kind !== 'venda' ? (
                <div className='grid gap-4 sm:grid-cols-2'>
                  <FilterSelect
                    label='Cripto (símbolo)'
                    value={f.symbol}
                    onChange={(v) => setF((p) => ({ ...p, symbol: v }))}
                    options={assetOptions}
                    placeholder='BTC'
                  />
                  <FilterSelect
                    label='Plataforma'
                    value={f.platform}
                    onChange={(v) => setF((p) => ({ ...p, platform: v }))}
                    options={platformOptions}
                    placeholder='Binance'
                  />
                </div>
              ) : !id ? (
                dataReady ? (
                  options.length === 0 ? (
                    <p className='rounded-xl bg-background-tertiary-default px-3 py-2.5 text-body-2-regular text-text-secondary'>
                      Você ainda não tem saldo em nenhum ativo para vender. Registre uma compra primeiro.
                    </p>
                  ) : (
                    <div>
                      <label className='mb-1 block text-body-2-medium text-text-secondary'>Ativo e plataforma</label>
                      <NativeSelect
                        value={selIdx}
                        onChange={(ev) => {
                          const p = options[Number(ev.target.value)];
                          if (p) setF((prev) => ({ ...prev, symbol: p.symbol, platform: p.platform }));
                        }}
                      >
                        <option value={-1}>Selecione...</option>
                        {options.map((p, i) => (
                          <option key={i} value={i}>{p.symbol} · {p.platform} (saldo {v.qty(p.balance)})</option>
                        ))}
                      </NativeSelect>
                    </div>
                  )
                ) : (
                  <p className='text-body-2-regular text-text-tertiary'>Carregando seus saldos...</p>
                )
              ) : (
                <div className='flex items-center gap-3'>
                  <CryptoIcon symbol={upperSymbol} />
                  <div>
                    <div className='text-body-medium text-text-primary'>{knownAsset?.nome ?? upperSymbol}</div>
                    <div className='text-body-2-regular text-text-tertiary'>{upperSymbol} · {canonicalPlatformName}</div>
                  </div>
                </div>
              )}

              {upperSymbol && (kind !== 'venda' || (kind === 'venda' && !id && selectedPosition)) && (
                <div className='mt-4 flex items-center gap-3'>
                  <CryptoIcon symbol={upperSymbol} />
                  <div>
                    <div className='text-body-medium text-text-primary'>{COINS[upperSymbol]?.name ?? knownAsset?.nome ?? upperSymbol}</div>
                    <div className='text-body-2-regular text-text-tertiary'>{upperSymbol}</div>
                  </div>
                </div>
              )}
            </Surface>

            <Surface className='p-5'>
              <SectionTitle icon={DollarMinimalisticLinear}>Valores</SectionTitle>
              <div className='mt-4 grid gap-4 sm:grid-cols-2'>
                <LabeledDateField
                  className='sm:col-span-2'
                  label={kind === 'ganho' ? 'Data do ganho' : `Data da ${kind}`}
                  value={f.date}
                  onChange={(iso) => setF((p) => ({ ...p, date: iso }))}
                />
                {numberField('valor', kind === 'compra' ? 'Valor da operação (R$) — sem taxa' : kind === 'venda' ? 'Valor bruto da venda (R$) — sem taxa' : 'Valor de aquisição (R$)', '0,00')}
                {numberField('quantidade', 'Quantidade', '0,00000000')}
                {numberField('cotacao', kind === 'ganho' ? 'Cotação no recebimento (R$)' : 'Cotação (R$)', '0,00')}
                {kind !== 'ganho' ? (
                  <Input
                    label='Taxa (R$)'
                    leadingIcon={SaleLinear}
                    type='text'
                    inputMode='decimal'
                    autoComplete='off'
                    value={fee}
                    onChange={(v) => setTaxa(onlyNumbers(v))}
                    placeholder='0,00'
                    isInvalid={invalidFee || feeAboveValue}
                    errorMessage={invalidFee ? 'Informe uma taxa válida.' : feeAboveValue ? 'A taxa não pode ser maior ou igual ao valor da venda.' : undefined}
                    hint={feePctText != null && finalFee > 0 ? `Taxa cobrada pela corretora. ≈ ${feePctText} do valor.` : 'Taxa cobrada pela corretora. Deixe vazio se não houver.'}
                  />
                ) : null}
              </div>

              {kind === 'ganho' && (
                <Button variant='secondary' size='small' leadingIcon={RefreshCircleLinear} onClick={fetchQuote} disabled={searching || !upperSymbol} className='mt-3'>
                  <LoadingLabel loading={searching} text='Buscando'>Buscar cotação na data</LoadingLabel>
                </Button>
              )}
              {kind === 'venda' && (
                <Button variant='secondary' size='small' leadingIcon={CashOutLinear} onClick={() => editField('quantidade', toFieldValue(currentBalance))} className='mt-3'>
                  Vender tudo ({v.qty(currentBalance)})
                </Button>
              )}

              <p className='mt-4 flex items-start gap-2 rounded-xl bg-background-tertiary-default px-3 py-2.5 text-body-2-regular text-text-secondary'>
                <InfoCircleLinear className='mt-0.5 size-4 shrink-0 text-foreground-icon-tertiary' aria-hidden />
                Preencha 2 dos 3 campos: o terceiro é calculado na hora.
              </p>

              {notice && <ErrorAlert className='mt-4'>{notice}</ErrorAlert>}
            </Surface>
          </div>

          <Surface className='p-5 lg:sticky lg:top-6'>
            <SectionTitle icon={BillListLinear}>Resumo</SectionTitle>
            <div className='mt-4 space-y-3'>
              <SummaryLine icon={WalletLinear} label='Ativo'>{upperSymbol || '-'}</SummaryLine>
              <SummaryLine icon={BuildingsLinear} label='Plataforma'>{canonicalPlatformName || '-'}</SummaryLine>
              <SummaryLine icon={CalendarLinear} label='Data'>{fmtDate(f.date)}</SummaryLine>
              {kind === 'venda' && (
                <SummaryLine icon={WalletLinear} label='Saldo atual' className='tabular-nums'><MaskedValue kind='qtd' value={currentBalance} /></SummaryLine>
              )}
              {kind !== 'ganho' && finalFee > 0 ? (
                <SummaryLine icon={SaleLinear} label='Taxa' className='tabular-nums'><MaskedValue kind='brl' value={finalFee} /></SummaryLine>
              ) : null}
              <div className='border-t border-separator-border pt-3'>
                <Stat
                  label={totalLabel}
                  value={<span className='tabular-nums'>{kind === 'compra' ? (purchaseTotal != null ? <MaskedValue kind='brl' value={purchaseTotal} /> : '-') : kind === 'venda' ? (!feeAboveValue && saleTotal != null ? <MaskedValue kind='brl' value={saleTotal} /> : '-') : (calc ? <MaskedValue kind='brl' value={calc.valor} /> : '-')}</span>}
                />
              </div>
              <div className='grid grid-cols-2 gap-3'>
                <Stat label='Quantidade' value={calc ? <MaskedValue kind='qtd' value={calc.qty} /> : '-'} />
                <Stat label='Cotação' value={calc ? v.marketBrl(calc.quote) : '-'} />
              </div>
              {kind === 'venda' && !feeAboveValue && saleResult != null && (
                <div className='flex items-center justify-between border-t border-separator-border pt-3'>
                  <span className='text-body-2-regular text-text-tertiary'>Resultado estimado</span>
                  <Money value={saleResult} className='text-body-medium' />
                </div>
              )}
            </div>

            <FormActions
              saving={saving}
              saveIcon={CheckCircleLinear}
              saveLabel={id ? 'Salvar alterações' : kind === 'compra' ? 'Salvar compra' : kind === 'venda' ? 'Salvar venda' : 'Salvar ganho'}
              onSave={save}
              onCancel={close}
              totalLabel={totalLabel}
              total={<>{kind === 'compra' ? (purchaseTotal != null ? <MaskedValue kind='brl' value={purchaseTotal} /> : '—') : kind === 'venda' ? (!feeAboveValue && saleTotal != null ? <MaskedValue kind='brl' value={saleTotal} /> : '—') : (calc ? <MaskedValue kind='brl' value={calc.valor} /> : '—')}</>}
            />
          </Surface>
        </FormLayout>
      )}
    </div>
  );
}
