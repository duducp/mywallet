import {
  calculateWallet, EPS, isPlatformTransfer, sortTransactions, type Position, type Transaction,
} from '@/lib/wallet';
import type { TransactionInput } from '@/lib/transactions-data';
import { canonicalAccount } from '@/lib/brands';
import { canonicalPlatform, COINS, parseMoney, parseNumber, resolveSymbol, toFieldValue } from '@/lib/util';
import { today } from '@/lib/format';

// Regras do formulário de cripto, sem React: do que foi digitado para os
// lançamentos a gravar e os erros de cada campo.

/** `swap` e `transfer` só existem na tela: cada um grava uma venda e uma compra. */
export type TransactionKind = Transaction['tipo'] | 'swap' | 'transfer';

export type TransactionDraft = {
  kind: TransactionKind;
  /** Ativo e plataforma do lançamento; na troca e na transferência, a origem. */
  symbol: string;
  platform: string;
  date: string;
  /** Só o que a pessoa digitou; o número que falta é calculado por fillThird. */
  amount: string;
  quantity: string;
  quote: string;
  fee: string;
  account: string;
  toSymbol: string;
  toPlatform: string;
  /** Quantidade recebida na troca. */
  received: string;
  /** Taxa de rede da transferência, no próprio ativo. */
  networkFee: string;
};

export type NumberField = 'amount' | 'quantity' | 'quote';
export type DraftErrors = Partial<Record<Exclude<keyof TransactionDraft, 'kind'> | 'asset', string>>;

export const isMove = (kind: TransactionKind) => kind === 'swap' || kind === 'transfer';
/** Tipos que tiram de um saldo existente: a origem é escolhida na lista de posições. */
export const usesBalance = (kind: TransactionKind) => kind === 'venda' || isMove(kind);

const KIND_BY_PARAM: Record<string, TransactionKind> = {
  sale: 'venda', gain: 'ganho', swap: 'swap', transfer: 'transfer',
};

export function emptyDraft(params?: URLSearchParams | null): TransactionDraft {
  return {
    kind: KIND_BY_PARAM[params?.get('type') ?? ''] ?? 'compra',
    symbol: (params?.get('symbol') ?? '').toUpperCase(),
    platform: params?.get('platform') ?? '',
    date: today(),
    amount: '', quantity: '', quote: '', fee: '', account: '',
    toSymbol: '', toPlatform: '', received: '', networkFee: '',
  };
}

export function draftOf(l: Transaction): TransactionDraft {
  return {
    ...emptyDraft(),
    kind: l.tipo,
    symbol: l.simbolo,
    platform: l.plataforma,
    date: l.data,
    amount: toFieldValue(l.valor),
    quantity: toFieldValue(l.quantidade),
    // Fica como calculada: corrigir valor ou quantidade ajusta a cotação junto.
    quote: '',
    fee: l.taxa > 0 ? toFieldValue(l.taxa) : '',
    account: l.conta ?? '',
  };
}

/** Troca de tipo: mantém os números; o ativo só sai se não houver saldo dele. */
export function withKind(draft: TransactionDraft, kind: TransactionKind, positions: Position[]): TransactionDraft {
  const keepsAsset = !usesBalance(kind)
    || positions.some((p) => p.symbol === draft.symbol && p.platform === draft.platform);
  return { ...draft, kind, ...(keepsAsset ? {} : { symbol: '', platform: '' }) };
}

const round = (n: number, digits: number) => Number(n.toFixed(digits));
const NUMBER_FIELDS: NumberField[] = ['amount', 'quantity', 'quote'];

/**
 * Com dois dos três números digitados, calcula o terceiro. Nunca altera o que
 * foi digitado: com os três preenchidos, `mismatch` traz a cotação esperada
 * quando a digitada foge mais de 1% dela (corretoras arredondam os três).
 */
export function fillThird(draft: Pick<TransactionDraft, NumberField>) {
  const amount = parseMoney(draft.amount);
  const quantity = parseNumber(draft.quantity);
  const quote = parseMoney(draft.quote);
  const values = { amount: draft.amount, quantity: draft.quantity, quote: draft.quote };
  const missing = NUMBER_FIELDS.filter((field) => !draft[field].trim());
  const positive = (n: number | null): n is number => n != null && Number.isFinite(n) && n > 0;

  if (missing.length === 0) {
    const expected = positive(amount) && positive(quantity) ? amount / quantity : null;
    const mismatch = expected != null && positive(quote) && Math.abs(quote / expected - 1) > 0.01 ? expected : null;
    return { values, auto: null, mismatch };
  }
  if (missing.length > 1) return { values, auto: null, mismatch: null };

  const auto = missing[0];
  let result: number | null = null;
  if (auto === 'amount' && positive(quantity) && positive(quote)) result = round(quantity * quote, 2);
  if (auto === 'quantity' && positive(amount) && positive(quote)) result = amount / quote;
  if (auto === 'quote' && positive(amount) && positive(quantity)) result = amount / quantity;
  if (result != null && result > 0) values[auto] = toFieldValue(result);
  return { values, auto, mismatch: null };
}

/** Menor saldo que o ativo teve na plataforma ao longo do histórico. */
function lowestBalance(ls: Transaction[], symbol: string, platform: string): number {
  let balance = 0;
  let lowest = 0;
  for (const l of sortTransactions(ls)) {
    if (l.simbolo !== symbol || l.plataforma !== platform) continue;
    balance += l.tipo === 'venda' ? -l.quantidade : l.quantidade;
    lowest = Math.min(lowest, balance);
  }
  return lowest;
}

/** A mudança deixa algum saldo negativo? Um histórico já negativo não conta. */
function overdraws(before: Transaction[], after: Transaction[], touched: Transaction[]): boolean {
  return touched.some(({ simbolo, plataforma }) => {
    const lowest = lowestBalance(after, simbolo, plataforma);
    return lowest < -EPS && lowest < lowestBalance(before, simbolo, plataforma) - EPS;
  });
}

const REQUIRED_DATE = 'Informe uma data válida (dd/mm/aaaa).';
const POSITIVE = 'Informe um número maior que zero.';
// Símbolo é curto e sem espaço; nome fora do catálogo não vira ativo novo.
const SYMBOL = /^[A-Z0-9][A-Z0-9.$_-]{0,14}$/;
const PREVIEW_ID = '__novo__';
const TRANSFER_PREVIEW = '__transferencia__';

type Context = {
  transactions: Transaction[];
  /** Os lançamentos já chegaram; sem eles não dá para conferir saldo. */
  ready: boolean;
  /** Lançamento em edição. */
  id?: string;
  accounts: string[];
};

/**
 * Interpreta o rascunho: nomes normalizados, números, erros por campo e as
 * linhas a gravar (`null` enquanto houver erro).
 */
export function resolveTransaction(draft: TransactionDraft, { transactions, ready, id, accounts }: Context) {
  const { kind } = draft;
  const errors: DraftErrors = {};
  const original = id ? transactions.find((l) => l.id === id) : undefined;
  const base = id ? transactions.filter((l) => l.id !== id) : transactions;
  const positions = calculateWallet(base, []).positions.filter((p) => p.balance > EPS);
  const platforms = [...new Set(transactions.map((l) => l.plataforma))];

  const symbol = resolveSymbol(draft.symbol, transactions);
  const platform = canonicalPlatform(draft.platform, platforms);
  const toSymbol = kind === 'transfer' ? symbol : resolveSymbol(draft.toSymbol, transactions);
  const toPlatform = canonicalPlatform(draft.toPlatform || (kind === 'swap' ? platform : ''), platforms);
  const account = canonicalAccount(draft.account, accounts);
  const position = positions.find((p) => p.symbol === symbol && p.platform === platform);
  const balance = position?.balance ?? 0;

  const numbers = isMove(kind)
    ? { values: { amount: draft.amount, quantity: draft.quantity, quote: '' }, auto: null, mismatch: null }
    : fillThird(draft);
  const amount = round(parseMoney(numbers.values.amount) ?? 0, 2);
  const quantity = round(parseNumber(numbers.values.quantity) ?? 0, 8);
  const quote = round(parseMoney(numbers.values.quote) ?? 0, 8);
  const fee = kind === 'compra' || kind === 'venda' ? round(parseMoney(draft.fee) ?? 0, 2) : 0;
  const received = round(parseNumber(draft.received) ?? 0, 8);
  const networkFee = round(parseNumber(draft.networkFee) ?? 0, 8);

  const nameOf = (s: string) => COINS[s]?.name ?? transactions.find((l) => l.simbolo === s)?.nome ?? s;
  const coinIdOf = (s: string) => COINS[s]?.id ?? transactions.find((l) => l.simbolo === s && l.coingecko_id)?.coingecko_id ?? null;
  const row = (
    tipo: Transaction['tipo'],
    asset: { symbol: string; platform: string },
    values: { quantity: number; amount: number; quote?: number; fee?: number },
    extra: Partial<Transaction> = {},
  ): Transaction => ({
    id: `${PREVIEW_ID}${tipo}`,
    tipo,
    simbolo: asset.symbol,
    nome: nameOf(asset.symbol),
    coingecko_id: coinIdOf(asset.symbol),
    plataforma: asset.platform,
    data: draft.date,
    quantidade: values.quantity,
    valor: values.amount,
    taxa: values.fee ?? 0,
    // O banco espera cotação positiva, mesmo num ativo que vale quase nada.
    cotacao: values.quote ?? Math.max(round(values.amount / values.quantity, 8), 1e-8),
    // Depois de tudo que já existe no mesmo dia, como o banco vai gravar.
    created_at: original?.created_at ?? '9999',
    ...extra,
  });

  let rows: Transaction[];
  if (kind === 'swap') {
    rows = [
      row('venda', { symbol, platform }, { quantity, amount }),
      row('compra', { symbol: toSymbol, platform: toPlatform }, { quantity: received, amount }),
    ];
  } else if (kind === 'transfer') {
    // O custo real é recalculado do histórico (calculateWallet); este valor é o
    // retrato do momento, para quem ler a linha isolada.
    const cost = Math.max(round(quantity * (position?.average ?? 0), 2), 0.01);
    const link = { transferencia_id: TRANSFER_PREVIEW };
    rows = [
      row('venda', { symbol, platform }, { quantity, amount: cost }, link),
      row('compra', { symbol, platform: toPlatform }, { quantity: round(quantity - networkFee, 8), amount: cost }, link),
    ];
  } else {
    const hasAccount = kind !== 'ganho' && (account || original?.conta);
    rows = [row(kind, { symbol, platform }, { quantity, amount, quote, fee }, hasAccount ? { conta: account || null } : {})];
  }

  // Origem
  if (usesBalance(kind) && !id) {
    if (!symbol || !platform) errors.asset = 'Escolha o ativo e a plataforma.';
    else if (!ready) errors.asset = 'Seus saldos ainda não carregaram.';
    else if (!position) errors.asset = 'Você não tem saldo desse ativo nessa plataforma.';
  } else {
    if (!symbol) errors.symbol = 'Informe a cripto.';
    else if (!SYMBOL.test(symbol)) errors.symbol = 'Use o símbolo do ativo, como BTC.';
    if (!platform) errors.platform = 'Informe a plataforma.';
  }

  if (!draft.date) errors.date = REQUIRED_DATE;

  // Números
  if (isMove(kind)) {
    if (!(quantity > 0)) errors.quantity = POSITIVE;
  } else {
    const filled = NUMBER_FIELDS.filter((field) => draft[field].trim());
    for (const [field, value] of [['amount', amount], ['quantity', quantity], ['quote', quote]] as const) {
      if (draft[field].trim() && !(value > 0)) errors[field] = POSITIVE;
    }
    if (filled.length < 2) {
      const next = NUMBER_FIELDS.find((field) => !draft[field].trim());
      if (next) errors[next] = 'Preencha pelo menos 2: valor, quantidade ou cotação.';
    } else if (numbers.auto && !NUMBER_FIELDS.some((field) => errors[field])
      && !({ amount, quantity, quote }[numbers.auto] > 0)) {
      errors[numbers.auto] = 'O resultado é pequeno demais. Confira os outros dois números.';
    }
    if (numbers.mismatch != null) errors.quote = 'Não bate com valor ÷ quantidade. Corrija ou apague um dos três.';
    if (draft.fee.trim() && kind !== 'ganho') {
      if (parseMoney(draft.fee) == null) errors.fee = 'Informe uma taxa válida.';
      else if (kind === 'venda' && fee >= amount) errors.fee = 'A taxa não pode ser maior ou igual ao valor da venda.';
    }
  }

  // Destino
  if (kind === 'swap') {
    if (!toSymbol) errors.toSymbol = 'Informe a cripto recebida.';
    else if (!SYMBOL.test(toSymbol)) errors.toSymbol = 'Use o símbolo do ativo, como USDT.';
    else if (toSymbol === symbol) errors.toSymbol = 'Escolha um ativo diferente do entregue.';
    if (!toPlatform) errors.toPlatform = 'Informe a plataforma.';
    if (!(received > 0)) errors.received = POSITIVE;
    if (!(amount > 0)) errors.amount = 'Informe quanto a troca valia em reais.';
  }
  if (kind === 'transfer') {
    if (!toPlatform) errors.toPlatform = 'Informe a plataforma de destino.';
    else if (toPlatform === platform) errors.toPlatform = 'Escolha uma plataforma diferente da origem.';
    if (draft.networkFee.trim() && parseNumber(draft.networkFee) == null) errors.networkFee = 'Informe uma taxa válida.';
    else if (quantity > 0 && networkFee >= quantity) errors.networkFee = 'A taxa precisa ser menor que a quantidade enviada.';
  }

  // Saldo: vale também ao editar uma compra que uma venda posterior já usou.
  const complete = !Object.values(errors).some(Boolean);
  if (complete && ready && overdraws(transactions, [...base, ...rows], original ? [original, ...rows] : rows)) {
    errors.quantity = kind === 'compra' || kind === 'ganho'
      ? 'Com esta mudança, uma venda já registrada ficaria sem saldo.'
      : quantity > balance + EPS
        ? 'Maior que o seu saldo nessa plataforma.'
        : 'Na data escolhida, o saldo era menor que essa quantidade.';
  }

  const valid = !Object.values(errors).some(Boolean);
  const sale = rows.find((l) => l.tipo === 'venda' && !isPlatformTransfer(l));
  const saleResult = valid && sale
    ? calculateWallet([...base, ...rows], []).result.get(sale.id) ?? null
    : null;

  return {
    symbol, platform, toSymbol, toPlatform, account, position, positions, balance,
    values: numbers.values, auto: numbers.auto, mismatch: numbers.mismatch,
    amount, quantity, quote, fee, received, networkFee,
    nameOf, coinIdOf, errors, saleResult,
    rows: valid ? rows : null,
  };
}

export type ResolvedTransaction = ReturnType<typeof resolveTransaction>;

/** Linhas de prévia no formato gravado, com um id novo ligando a transferência. */
export function recordsOf(rows: Transaction[]): TransactionInput[] {
  const transferId = rows.some(isPlatformTransfer) ? crypto.randomUUID() : null;
  return rows.map(({ id: _id, numero: _numero, created_at: _created, coingecko_id, ...record }) => ({
    ...record,
    ...(coingecko_id ? { coingecko_id } : {}),
    ...(transferId ? { transferencia_id: transferId } : {}),
  }));
}
