export type EntryType = 'income' | 'expense';

export type FinancialEntry = {
  id: string;
  type: EntryType;
  description: string;
  category: string;
  account: string | null;
  amount: number;
  /** AAAA-MM-DD */
  occurred_on: string;
  created_at: string;
};

export type FinanceSummary = { income: number; expense: number; balance: number };
export type CategoryTotal = { category: string; total: number; share: number };

type Categoria = { value: string; label: string };

export const INCOME_CATEGORIES: Categoria[] = [
  { value: 'salary', label: 'Salário' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'investment', label: 'Investimentos' },
  { value: 'gift', label: 'Presente' },
  { value: 'refund', label: 'Reembolso' },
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
  { value: 'other', label: 'Outros' },
];

export const categoriesOf = (type: EntryType) => (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES);

export function categoryLabel(type: EntryType, value: string): string {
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
    if (entry.type === 'income') income += entry.amount;
    else expense += entry.amount;
  }
  return { income, expense, balance: income - expense };
}

export function totalsByCategory(entries: FinancialEntry[], month?: string): CategoryTotal[] {
  const totais = new Map<string, number>();
  let soma = 0;
  for (const entry of entries) {
    if (!noMes(entry, month)) continue;
    totais.set(entry.category, (totais.get(entry.category) ?? 0) + entry.amount);
    soma += entry.amount;
  }
  return [...totais.entries()]
    .map(([category, total]) => ({ category, total, share: soma ? (total / soma) * 100 : 0 }))
    .sort((a, b) => b.total - a.total);
}
