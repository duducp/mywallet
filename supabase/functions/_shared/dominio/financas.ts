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

type Categoria = { value: string; label: string };

export const INCOME_CATEGORIES: Categoria[] = [
  { value: 'salary', label: 'Salário' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'investment', label: 'Investimentos' },
  { value: 'gift', label: 'Presente' },
  { value: 'refund', label: 'Reembolso' },
  { value: 'adjustment', label: 'Ajuste' },
  { value: 'other', label: 'Outros' },
];

export const EXPENSE_CATEGORIES: Categoria[] = [
  { value: 'housing', label: 'Moradia' },
  { value: 'food', label: 'Alimentação' },
  { value: 'transport', label: 'Transporte' },
  { value: 'health', label: 'Saúde' },
  { value: 'education', label: 'Educação' },
  { value: 'leisure', label: 'Lazer' },
  { value: 'shopping', label: 'Compras' },
  { value: 'bills', label: 'Contas' },
  { value: 'taxes', label: 'Impostos' },
  { value: 'transfer', label: 'Transferência' },
  { value: 'adjustment', label: 'Ajuste' },
  { value: 'other', label: 'Outros' },
];

export const categoriesOf = (type: EntryType) => (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES);

/** Código da categoria usada para guardar/resgatar dinheiro da caixinha. */
export const CAIXINHA_CATEGORY = 'savings';

/** Movimento de caixinha: sai do saldo disponível, mas fica fora dos totais. */
export function isCaixinha(entry: Pick<FinancialEntry, 'category'>): boolean {
  return entry.category === CAIXINHA_CATEGORY;
}

/** Quanto está guardado na caixinha (guardado − resgatado). */
export function caixinhaBalance(entries: FinancialEntry[]): number {
  let saldo = 0;
  for (const entry of entries) {
    if (!isCaixinha(entry)) continue;
    if (entry.type === 'expense') saldo += entry.amount;
    else if (entry.type === 'income') saldo -= entry.amount;
  }
  return saldo;
}

/**
 * Saldo disponível nas contas: todas as entradas menos todas as saídas, sem
 * transferências. Caixinha conta como saída/entrada aqui porque o dinheiro
 * saiu (ou voltou) do saldo disponível; o patrimônio decide depois se soma a
 * caixinha de volta.
 */
export function cashBalance(entries: FinancialEntry[]): number {
  let saldo = 0;
  for (const entry of entries) {
    if (entry.type === 'income') saldo += entry.amount;
    else if (entry.type === 'expense') saldo -= entry.amount;
  }
  return saldo;
}

export function categoryLabel(type: EntryKind, value: string): string {
  if (type === 'transfer') return 'Transferência';
  if (value === CAIXINHA_CATEGORY) {
    return type === 'income' ? 'Resgate da caixinha' : 'Caixinha';
  }
  const achada = categoriesOf(type).find((c) => c.value === value);
  return achada?.label ?? value;
}

/** 'AAAA-MM' de uma data ISO. */
export const monthKey = (iso: string) => iso.slice(0, 7);

export function currentMonth(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonth(key: string, delta: number): string {
  const [ano, mes] = key.split('-').map(Number);
  const data = new Date(ano, (mes ?? 1) - 1 + delta, 1);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function monthLabel(key: string): string {
  const [ano, mes] = key.split('-').map(Number);
  const nome = MESES[(mes ?? 1) - 1] ?? '';
  return `${nome} de ${ano}`;
}

const noMes = (entry: FinancialEntry, month?: string) => !month || monthKey(entry.occurred_on) === month;

export function summaryOf(entries: FinancialEntry[], month?: string): FinanceSummary {
  let income = 0;
  let expense = 0;
  for (const entry of entries) {
    if (!noMes(entry, month)) continue;
    // Transferência não é receita nem despesa: o dinheiro só muda de conta.
    // Caixinha também fica fora do resumo: o dinheiro só está guardado.
    if (isCaixinha(entry)) continue;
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
    const origem = entry.account?.trim();
    const destino = entry.account_to?.trim();
    const participa = entry.type === 'transfer'
      ? origem === account || destino === account
      : origem === account;
    if (!participa) continue;
    count++;
    if (entry.type === 'income') income += entry.amount;
    else if (entry.type === 'expense') expense += entry.amount;
    else if (origem === account) transfersOut += entry.amount;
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
  const saldos = new Map<string, number>();
  const somar = (nome: string, valor: number) => {
    saldos.set(nome, (saldos.get(nome) ?? 0) + valor);
  };

  for (const entry of entries) {
    const conta = entry.account?.trim();
    if (entry.type === 'transfer') {
      if (conta) somar(conta, -entry.amount);
      const destino = entry.account_to?.trim();
      if (destino) somar(destino, entry.amount);
      continue;
    }
    if (!conta) continue;
    somar(conta, entry.type === 'income' ? entry.amount : -entry.amount);
  }

  return [...saldos.entries()]
    .map(([account, balance]) => ({ account, balance }))
    .sort((a, b) => b.balance - a.balance || a.account.localeCompare(b.account, 'pt-BR'));
}

export type TotalCategoria = { rotulo: string; valor: number };

/**
 * Saídas somadas por categoria (rótulo pt-BR), da maior para a menor. A
 * caixinha fica fora, como no resumo: o dinheiro só está guardado.
 */
export function expenseByCategory(
  entries: FinancialEntry[],
  incluir: (entry: FinancialEntry) => boolean = () => true,
): TotalCategoria[] {
  const totais = new Map<string, number>();
  for (const entry of entries) {
    if (entry.type !== 'expense' || isCaixinha(entry) || !incluir(entry)) continue;
    const rotulo = categoryLabel('expense', entry.category);
    totais.set(rotulo, (totais.get(rotulo) ?? 0) + entry.amount);
  }
  return [...totais.entries()]
    .map(([rotulo, valor]) => ({ rotulo, valor }))
    .sort((a, b) => b.valor - a.valor);
}
