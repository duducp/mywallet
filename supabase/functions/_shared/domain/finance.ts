// Módulo puro compartilhado entre o app (Next) e as Edge Functions (Deno).
// Não importe nada aqui: o Deno exige extensão .ts e o Next usa o alias @/.

export type EntryType = 'income' | 'expense';

/** Uma movimentação pode ser entrada, saída ou transferência entre contas. */
export type EntryKind = EntryType | 'transfer';

export type FinancialEntry = {
  id: string;
  type: EntryKind;
  description: string;
  category: string;
  account: string | null;
  /** Conta de destino, só em transferências. */
  account_to: string | null;
  amount: number;
  /** AAAA-MM-DD */
  occurred_on: string;
  created_at: string;
};

export type FinanceSummary = { income: number; expense: number; balance: number };

type CategoryOption = { value: string; label: string };

export const INCOME_CATEGORIES: CategoryOption[] = [
  { value: 'salary', label: 'Salário' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'investment', label: 'Investimentos' },
  { value: 'gift', label: 'Presente' },
  { value: 'refund', label: 'Reembolso' },
  { value: 'adjustment', label: 'Ajuste' },
  { value: 'other', label: 'Outros' },
];

export const EXPENSE_CATEGORIES: CategoryOption[] = [
  { value: 'housing', label: 'Moradia' },
  { value: 'food', label: 'Alimentação' },
  { value: 'transport', label: 'Transporte' },
  { value: 'health', label: 'Saúde' },
  { value: 'education', label: 'Educação' },
  { value: 'leisure', label: 'Lazer' },
  { value: 'shopping', label: 'Compras' },
  { value: 'bills', label: 'Contas' },
  { value: 'taxes', label: 'Impostos' },
  // “Transferência” é o tipo que move dinheiro entre as contas da própria pessoa.
  { value: 'transfer', label: 'Pix para alguém' },
  { value: 'adjustment', label: 'Ajuste' },
  { value: 'other', label: 'Outros' },
];

export const categoriesOf = (type: EntryType) => (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES);

/** Código da categoria usada para guardar/resgatar dinheiro da caixinha. */
export const PIGGY_BANK_CATEGORY = 'savings';

/** Movimento de caixinha: sai do saldo disponível, mas fica fora dos totais. */
export function isCaixinha(entry: Pick<FinancialEntry, 'category'>): boolean {
  return entry.category === PIGGY_BANK_CATEGORY;
}

/** Código da movimentação derivada de uma compra ou venda de cripto. */
export const CRYPTO_CATEGORY = 'crypto';

export function isCryptoMove(entry: Pick<FinancialEntry, 'category'>): boolean {
  return entry.category === CRYPTO_CATEGORY;
}

/**
 * Dinheiro que só mudou de forma (caixinha ou cripto): mexe no saldo da conta,
 * mas não é receita nem despesa.
 */
export const isInternalMove = (entry: Pick<FinancialEntry, 'category'>) => isCaixinha(entry) || isCryptoMove(entry);

const CRYPTO_ENTRY_PREFIX = 'crypto:';

/**
 * Efeito em reais de um lançamento de cripto pago ou recebido por uma conta.
 * É derivado, não gravado: editar ou apagar o lançamento corrige o saldo junto.
 */
export function cryptoCashEntry(move: {
  id: string;
  tipo: string;
  simbolo: string;
  conta?: string | null;
  data: string;
  valor: number;
  taxa: number;
  created_at: string;
}): FinancialEntry | null {
  const account = move.conta?.trim();
  if (!account || (move.tipo !== 'compra' && move.tipo !== 'venda')) return null;
  const isPurchase = move.tipo === 'compra';
  return {
    id: CRYPTO_ENTRY_PREFIX + move.id,
    type: isPurchase ? 'expense' : 'income',
    description: `${isPurchase ? 'Compra' : 'Venda'} de ${move.simbolo}`,
    category: CRYPTO_CATEGORY,
    account,
    account_to: null,
    amount: isPurchase ? move.valor + move.taxa : move.valor - move.taxa,
    occurred_on: move.data,
    created_at: move.created_at,
  };
}

/** Id do lançamento de cripto que originou a movimentação derivada. */
export const transactionIdOf = (entry: Pick<FinancialEntry, 'id'>) => entry.id.slice(CRYPTO_ENTRY_PREFIX.length);

/** Quanto está guardado na caixinha (guardado − resgatado). */
export function piggyBankBalance(entries: FinancialEntry[]): number {
  let balance = 0;
  for (const entry of entries) {
    if (!isCaixinha(entry)) continue;
    if (entry.type === 'expense') balance += entry.amount;
    else if (entry.type === 'income') balance -= entry.amount;
  }
  return balance;
}

/**
 * Saldo disponível nas contas: todas as entradas menos todas as saídas, sem
 * transferências. Caixinha conta como saída/entrada aqui porque o dinheiro
 * saiu (ou voltou) do saldo disponível; o patrimônio decide depois se soma a
 * caixinha de volta.
 */
export function cashBalance(entries: FinancialEntry[]): number {
  let balance = 0;
  for (const entry of entries) {
    if (entry.type === 'income') balance += entry.amount;
    else if (entry.type === 'expense') balance -= entry.amount;
  }
  return balance;
}

export function categoryLabel(type: EntryKind, value: string): string {
  if (type === 'transfer') return 'Transferência';
  if (value === PIGGY_BANK_CATEGORY) {
    return type === 'income' ? 'Resgate da caixinha' : 'Caixinha';
  }
  if (value === CRYPTO_CATEGORY) return type === 'income' ? 'Venda de cripto' : 'Compra de cripto';
  const found = categoriesOf(type).find((c) => c.value === value);
  return found?.label ?? value;
}

/** 'AAAA-MM' de uma data ISO. */
export const monthKey = (iso: string) => iso.slice(0, 7);

export function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonth(key: string, delta: number): string {
  const [year, month] = key.split('-').map(Number);
  const data = new Date(year, (month ?? 1) - 1 + delta, 1);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function monthLabel(key: string): string {
  const [year, month] = key.split('-').map(Number);
  const name = MONTHS[(month ?? 1) - 1] ?? '';
  return `${name} de ${year}`;
}

const inMonth = (entry: FinancialEntry, month?: string) => !month || monthKey(entry.occurred_on) === month;

export function summaryOf(entries: FinancialEntry[], month?: string): FinanceSummary {
  let income = 0;
  let expense = 0;
  for (const entry of entries) {
    if (!inMonth(entry, month)) continue;
    // Transferência não é receita nem despesa: o dinheiro só muda de conta.
    // Caixinha e cripto também ficam fora: o dinheiro só mudou de forma.
    if (isInternalMove(entry)) continue;
    if (entry.type === 'income') income += entry.amount;
    else if (entry.type === 'expense') expense += entry.amount;
  }
  return { income, expense, balance: income - expense };
}

export type AccountBalance = { account: string; balance: number };

export type AccountSummary = AccountBalance & {
  income: number;
  expense: number;
  transfersIn: number;
  transfersOut: number;
  count: number;
};

/** Retrato de uma conta: saldo, entradas, saídas, transferências e movimentações. */
export function accountSummary(entries: FinancialEntry[], account: string): AccountSummary {
  let income = 0;
  let expense = 0;
  let transfersIn = 0;
  let transfersOut = 0;
  let count = 0;

  for (const entry of entries) {
    const origin = entry.account?.trim();
    const destination = entry.account_to?.trim();
    const participates = entry.type === 'transfer'
      ? origin === account || destination === account
      : origin === account;
    if (!participates) continue;
    count++;
    if (entry.type === 'income') income += entry.amount;
    else if (entry.type === 'expense') expense += entry.amount;
    else if (origin === account) transfersOut += entry.amount;
    else transfersIn += entry.amount;
  }

  return {
    account,
    balance: income - expense - transfersOut + transfersIn,
    income,
    expense,
    transfersIn,
    transfersOut,
    count,
  };
}

/**
 * Saldo derivado por conta, sem tabela própria: entradas − saídas mais as
 * transferências recebidas e menos as enviadas.
 */
export function accountBalances(entries: FinancialEntry[]): AccountBalance[] {
  const balances = new Map<string, number>();
  const addTo = (name: string, value: number) => {
    balances.set(name, (balances.get(name) ?? 0) + value);
  };

  for (const entry of entries) {
    const account = entry.account?.trim();
    if (entry.type === 'transfer') {
      if (account) addTo(account, -entry.amount);
      const destination = entry.account_to?.trim();
      if (destination) addTo(destination, entry.amount);
      continue;
    }
    if (!account) continue;
    addTo(account, entry.type === 'income' ? entry.amount : -entry.amount);
  }

  return [...balances.entries()]
    .map(([account, balance]) => ({ account, balance }))
    .sort((a, b) => b.balance - a.balance || a.account.localeCompare(b.account, 'pt-BR'));
}

export type CategoryTotal = { label: string; value: number };

/**
 * Saídas somadas por categoria (rótulo pt-BR), da maior para a menor.
 * Caixinha e cripto ficam fora, como no resumo.
 */
export function expenseByCategory(
  entries: FinancialEntry[],
  include: (entry: FinancialEntry) => boolean = () => true,
): CategoryTotal[] {
  const totals = new Map<string, number>();
  for (const entry of entries) {
    if (entry.type !== 'expense' || isInternalMove(entry) || !include(entry)) continue;
    const label = categoryLabel('expense', entry.category);
    totals.set(label, (totals.get(label) ?? 0) + entry.amount);
  }
  return [...totals.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}
