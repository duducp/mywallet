import { isPurchase, isSale, transactionTotal, type Quote, type Transaction } from '@/lib/wallet';

// Histórico do patrimônio montado a partir de duas fontes reais:
// - os lançamentos do usuário (quantidade em posse em cada dia);
// - o histórico de preços que a CoinGecko devolve por ativo.
// Nada aqui inventa preço: se um ativo não tiver série, ele fica fora do
// gráfico e a cobertura é informada para a tela.

export type Range = '24h' | '7d' | '30d' | '90d' | 'total';

export const RANGES: { value: Range; label: string }[] = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: '90d', label: '90 dias' },
  { value: 'total', label: 'Total' },
];

/** Par `[timestamp em ms, preço em BRL]` devolvido pela CoinGecko. */
export type PricePoint = [number, number];

export type NetWorthPoint = { t: number; value: number };

const DAY_MS = 86_400_000;
const DEMO_DAY_LIMIT = 365;

function utcDay(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

function startOfDay(data: string): number {
  return Date.parse(`${data}T00:00:00Z`);
}

/** Data do primeiro lançamento (AAAA-MM-DD) ou null. */
function firstTransaction(transactions: Transaction[]): string | null {
  let smallest: string | null = null;
  for (const l of transactions) {
    if (!l.data) continue;
    if (smallest == null || l.data < smallest) smallest = l.data;
  }
  return smallest;
}

/**
 * Janela do período selecionado. O plano Demo da CoinGecko só entrega 365
 * dias, então "Total" nunca olha além disso — a tela avisa quando limitar.
 */
export function periodWindow(
  range: Range,
  transactions: Transaction[],
  now = Date.now(),
): { startsAt: number; days: number; limited: boolean } {
  const first = firstTransaction(transactions);
  const sinceFirst = first
    ? Math.max(1, Math.ceil((now - startOfDay(first)) / DAY_MS))
    : 30;

  switch (range) {
    case '24h':
      return { startsAt: now - DAY_MS, days: 1, limited: false };
    case '7d':
      return { startsAt: now - 7 * DAY_MS, days: 7, limited: false };
    case '30d':
      return { startsAt: now - 30 * DAY_MS, days: 30, limited: false };
    case '90d':
      return { startsAt: now - 90 * DAY_MS, days: 90, limited: false };
    default: {
      const days = Math.min(DEMO_DAY_LIMIT, Math.max(7, sinceFirst));
      return { startsAt: now - days * DAY_MS, days, limited: sinceFirst > DEMO_DAY_LIMIT };
    }
  }
}

/**
 * Monta a série de patrimônio. Só entram ativos que têm série de preços;
 * `cobertura` diz quanto do valor atual essas séries representam.
 * Os pontos seguem os timestamps reais da CoinGecko (horários no recorte de
 * 24h, diários nos demais).
 */
export function buildNetWorthSeries({
  transactions,
  series,
  currentPrices,
  startsAt,
  end = Date.now(),
}: {
  transactions: Transaction[];
  /** Série de preços por símbolo (chave em maiúsculas). */
  series: Map<string, PricePoint[]>;
  /** Preço atual por símbolo — fecha o gráfico no valor real de hoje. */
  currentPrices: Map<string, number>;
  startsAt: number;
  end?: number;
}): { points: NetWorthPoint[]; coverage: number } {
  const bySymbol = new Map<string, PricePoint[]>();
  // Só entram amostras com preço real; o início da janela não é um ponto.
  const timings = new Set<number>([end]);

  for (const [symbol, serie] of series) {
    const clearAll = serie
      .filter(([t, price]) => Number.isFinite(t) && Number.isFinite(price) && price > 0)
      .sort((a, b) => a[0] - b[0]);
    if (clearAll.length < 2) continue;
    bySymbol.set(symbol, clearAll);
    for (const [t] of clearAll) {
      if (t >= startsAt && t <= end) timings.add(t);
    }
  }

  let samples = [...timings].sort((a, b) => a - b);
  // Um teto evita séries gigantes em telas pequenas; mantém o último ponto.
  if (samples.length > 400) {
    const stride = (samples.length - 1) / 399;
    samples = Array.from({ length: 400 }, (_, i) => samples[Math.round(i * stride)]);
  }
  if (samples.length < 2) return { points: [], coverage: 0 };

  // Lançamentos ordenados por data para acumular a quantidade em posse.
  const events = [...transactions]
    .filter((l) => l.data)
    .sort((a, b) => (a.data !== b.data ? (a.data < b.data ? -1 : 1) : a.created_at < b.created_at ? -1 : 1));

  const qty = new Map<string, number>();
  const indexes = new Map<string, number>();
  let cursor = 0;
  const points: NetWorthPoint[] = [];

  for (const t of samples) {
    const day = utcDay(t);
    while (cursor < events.length && events[cursor].data <= day) {
      const l = events[cursor];
      const s = l.simbolo.toUpperCase();
      const delta = l.tipo === 'venda' ? -l.quantidade : l.quantidade;
      qty.set(s, (qty.get(s) ?? 0) + delta);
      cursor++;
    }

    let value = 0;
    for (const [symbol, quantity] of qty) {
      if (quantity === 0) continue;
      const prices = bySymbol.get(symbol);
      if (!prices) continue;

      if (t === end) {
        const current = currentPrices.get(symbol);
        if (current != null) { value += quantity * current; continue; }
      }

      // Avança o ponteiro só para frente: série e amostras estão ordenadas.
      let i = indexes.get(symbol) ?? 0;
      while (i + 1 < prices.length && prices[i + 1][0] <= t) i++;
      indexes.set(symbol, i);
      // Cada moeda começa a série num horário um pouco diferente. Antes da
      // primeira amostra vale o primeiro preço conhecido: contar zero criava
      // uma alta falsa logo no começo do gráfico.
      value += quantity * prices[i][1];
    }
    points.push({ t, value });
  }

  // Cobertura: quanto do patrimônio atual as séries conseguem representar.
  let currentTotal = 0;
  let coveredCurrent = 0;
  for (const [symbol, quantity] of qty) {
    if (quantity === 0) continue;
    const price = currentPrices.get(symbol);
    if (price == null) continue;
    currentTotal += quantity * price;
    if (bySymbol.has(symbol)) coveredCurrent += quantity * price;
  }
  const coverage = currentTotal > 0 ? coveredCurrent / currentTotal : 0;

  return { points, coverage };
}

/**
 * Variação de mercado nas últimas 24h a partir de uma série de preços.
 * É dado público do ativo (não é o resultado da posição do usuário).
 */
export function change24h(series: PricePoint[] | undefined): number | null {
  if (!series || series.length < 2) return null;
  const [tFim, endPrice] = series[series.length - 1];
  const target = tFim - 24 * 60 * 60 * 1000;
  let base: number | null = null;
  for (const [t, price] of series) {
    if (t > target) break;
    base = price;
  }
  if (base == null) base = series[0][1];
  if (!(base > 0) || !(endPrice > 0)) return null;
  return ((endPrice - base) / base) * 100;
}

export function seriesVariation(points: NetWorthPoint[]): { absolute: number; percentage: number | null } | null {
  if (points.length < 2) return null;
  const first = points[0].value;
  const last = points[points.length - 1].value;
  const absolute = last - first;
  return { absolute, percentage: first > 0 ? (absolute / first) * 100 : null };
}

/**
 * Parte da variação que veio do preço das criptos: tira do valor o que foi
 * comprado e devolve o que foi vendido depois do primeiro ponto.
 */
export function marketChange(points: NetWorthPoint[], transactions: Transaction[]): number {
  if (points.length < 2) return 0;
  // Mesmo corte de `buildNetWorthSeries`: o dia do primeiro ponto já está nele.
  const from = utcDay(points[0].t);
  const until = utcDay(points[points.length - 1].t);
  let change = points[points.length - 1].value - points[0].value;
  for (const transaction of transactions) {
    if (!transaction.data || transaction.data <= from || transaction.data > until) continue;
    if (isPurchase(transaction)) change -= transactionTotal(transaction);
    else if (isSale(transaction)) change += transactionTotal(transaction);
  }
  return change;
}

/** Mensagem curta usada nos eixos e dicas do gráfico. */
export function shortDay(t: number): string {
  // UTC para casar com os timestamps da CoinGecko e com `utcDay` acima.
  return new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
}

/**
 * Identificador da CoinGecko por símbolo, usando o que já está salvo no
 * lançamento/cotação e, por último, a tabela local de moedas conhecidas.
 */
export function assetIdsOf(
  positions: { symbol: string; balance: number }[],
  transactions: Transaction[],
  quotes: Pick<Quote, 'simbolo' | 'coingecko_id'>[],
  coins: Record<string, { id: string }>,
): Map<string, string> {
  const bySymbol = new Map<string, string>();
  for (const l of transactions) {
    const s = l.simbolo.toUpperCase();
    if (l.coingecko_id && !bySymbol.has(s)) bySymbol.set(s, l.coingecko_id);
  }
  for (const c of quotes) {
    const s = c.simbolo.toUpperCase();
    if (c.coingecko_id && !bySymbol.has(s)) bySymbol.set(s, c.coingecko_id);
  }
  for (const p of positions) {
    if (Math.abs(p.balance) <= 1e-9) continue;
    const s = p.symbol.toUpperCase();
    if (!bySymbol.has(s) && coins[s]) bySymbol.set(s, coins[s].id);
  }
  return bySymbol;
}

