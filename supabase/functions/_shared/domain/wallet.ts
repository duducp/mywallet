// Módulo puro compartilhado entre o app (Next) e as Edge Functions (Deno).
// Não importe nada aqui: o Deno exige extensão .ts e o Next usa o alias @/.

// Compras e vendas na mesma tabela. A venda não aponta para uma compra:
// vale pelo ativo + plataforma, e o saldo nunca pode ficar negativo.
export type Transaction = {
  id: string;
  numero?: number;
  tipo: 'compra' | 'venda' | 'ganho';
  simbolo: string;
  nome: string;
  coingecko_id: string | null;
  plataforma: string;
  data: string;
  quantidade: number;
  valor: number;
  taxa: number;
  cotacao: number;
  created_at: string;
  /** Conta em reais que pagou a compra ou recebeu a venda; vazio não mexe no dinheiro. */
  conta?: string | null;
  /** Liga a saída e a entrada de uma transferência entre plataformas. */
  transferencia_id?: string | null;
};

/** Metade de uma transferência entre plataformas: muda o ativo de lugar, sem lucro. */
export const isPlatformTransfer = (l: Pick<Transaction, 'transferencia_id'>) => Boolean(l.transferencia_id);
export const isPurchase = (l: Pick<Transaction, 'tipo' | 'transferencia_id'>) => l.tipo === 'compra' && !isPlatformTransfer(l);
export const isSale = (l: Pick<Transaction, 'tipo' | 'transferencia_id'>) => l.tipo === 'venda' && !isPlatformTransfer(l);

export type Quote = {
  simbolo: string;
  cotacao: number;
  data_cotacao: string;
  coingecko_id: string | null;
};

/** Converte a linha crua do banco (numeric vem como string) em Lancamento. */
export function normalizeTransaction(l: Record<string, unknown>): Transaction {
  return {
    ...(l as unknown as Transaction),
    numero: Number(l.numero),
    quantidade: Number(l.quantidade),
    valor: Number(l.valor),
    taxa: Number(l.taxa ?? 0),
    cotacao: Number(l.cotacao),
  };
}

export const EPS = 1e-9;

export type Position = {
  symbol: string;
  name: string;
  platform: string;
  balance: number;
  cost: number;
  average: number;
  quote: number | null;
  currentValue: number | null;
  profit: number | null;
  pct: number | null;
  realized: number;
};

/** Resumo do patrimônio para o card e para o impacto dos alertas. */
export function walletSummary(positions: Position[]) {
  const withQuote = positions.filter((p) => p.currentValue != null);
  const current = withQuote.reduce((s, p) => s + (p.currentValue ?? 0), 0);
  const invested = withQuote.reduce((s, p) => s + p.cost, 0);
  const unrealized = current - invested;
  return { atual: current, invested, naoReal: unrealized, pct: invested ? (unrealized / invested) * 100 : 0 };
}

// No mesmo dia: o que entra, depois as transferências e por último as vendas,
// para o ativo comprado hoje poder ser transferido e vendido hoje.
const dayRank = (l: Transaction) => (isPlatformTransfer(l) ? 1 : l.tipo === 'venda' ? 2 : 0);

// Ordem cronológica: data, compras antes de vendas no mesmo dia, depois ordem de criação.
// É a mesma ordem usada pela trava de saldo no banco.
export function sortTransactions(ls: Transaction[]): Transaction[] {
  return [...ls].sort((a, b) => {
    if (a.data !== b.data) return a.data < b.data ? -1 : 1;
    if (dayRank(a) !== dayRank(b)) return dayRank(a) - dayRank(b);
    if (a.created_at !== b.created_at) return a.created_at < b.created_at ? -1 : 1;
    // As duas metades nascem juntas: a saída vem antes para levar o custo.
    if (isPlatformTransfer(a) && a.tipo !== b.tipo) return a.tipo === 'venda' ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

// Valor total do lançamento: compra paga a taxa, venda recebe o líquido.
export const transactionTotal = (l: Pick<Transaction, 'tipo' | 'valor' | 'taxa'>) =>
  l.tipo === 'compra' ? l.valor + l.taxa : l.tipo === 'venda' ? l.valor - l.taxa : l.valor;

// Posições por ativo + plataforma, com preço médio. Cada venda consome o saldo ao preço médio da hora.
export function calculateWallet(ls: Transaction[], quotes: Quote[]) {
  const quote = new Map(quotes.map((c) => [c.simbolo.toUpperCase(), c.cotacao] as [string, number]));
  const map = new Map<string, { symbol: string; name: string; platform: string; balance: number; cost: number; realized: number }>();
  const result = new Map<string, number>();
  // Custo que cada transferência tirou da origem, para entrar igual no destino.
  const movedCost = new Map<string, number>();

  for (const l of sortTransactions(ls)) {
    const k = JSON.stringify([l.simbolo, l.plataforma]);
    let p = map.get(k);
    if (!p) {
      p = { symbol: l.simbolo, name: l.nome, platform: l.plataforma, balance: 0, cost: 0, realized: 0 };
      map.set(k, p);
    }
    p.name = l.nome;
    if (l.tipo !== 'venda') {
      p.balance += l.quantidade;
      p.cost += (l.transferencia_id ? movedCost.get(l.transferencia_id) : undefined) ?? transactionTotal(l);
    } else {
      const average = p.balance > EPS ? p.cost / p.balance : 0;
      const coveredQty = Math.min(l.quantidade, Math.max(p.balance, 0));
      const soldCost = coveredQty * average;
      if (l.transferencia_id) {
        movedCost.set(l.transferencia_id, soldCost);
      } else {
        const profit = transactionTotal(l) - soldCost;
        p.realized += profit;
        result.set(l.id, profit);
      }
      p.balance -= l.quantidade;
      p.cost -= soldCost;
    }
  }

  const positions: Position[] = [...map.values()].map((p) => {
    const isOpen = p.balance > EPS;
    const negative = p.balance < -EPS;
    const c = quote.get(p.symbol.toUpperCase()) ?? null;
    const currentValue = (isOpen || negative) && c != null ? p.balance * c : null;
    const profit = currentValue != null ? currentValue - p.cost : null;
    const pct = profit != null && p.cost > 0 ? (profit / p.cost) * 100 : null;
    return {
      symbol: p.symbol, name: p.name, platform: p.platform,
      balance: isOpen || negative ? p.balance : 0, cost: isOpen ? p.cost : 0, average: isOpen ? p.cost / p.balance : 0,
      quote: c, currentValue, profit, pct, realized: p.realized,
    };
  });

  return { positions, result };
}

/** Completa valor, quantidade e cotação a partir de dois dos três. */
export function completePurchase(value: number | null, qty: number | null, quote: number | null) {
  const missingCount = [value, qty, quote].filter((x) => x == null).length;
  if (missingCount > 1) return null;
  if (value == null) value = qty! * quote!;
  else if (qty == null) qty = value / quote!;
  else if (quote == null) quote = value / qty;
  return { valor: value!, qty: qty!, quote: quote! };
}

/** Como completePurchase, mas só devolve trio finito e positivo. */
export function validPurchase(value: number | null, qty: number | null, quote: number | null) {
  const c = completePurchase(value, qty, quote);
  const ok = (n: number) => Number.isFinite(n) && n > 0;
  return c && ok(c.valor) && ok(c.qty) && ok(c.quote) ? c : null;
}
