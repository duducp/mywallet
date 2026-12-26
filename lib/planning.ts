import {
  categoryLabel, EXPENSE_CATEGORIES, isInternalMove, monthKey, shiftMonth, type EntryKind, type FinancialEntry,
} from '@/lib/finance';

// Regras do planejamento, sem React: limite por categoria, repetição mensal e
// comparação com o mês anterior.

/** Movimentação que o banco lança sozinho todo mês (scripts/planning.sql). */
export type RecurringEntry = {
  id: string;
  type: EntryKind;
  description: string;
  category: string;
  account: string | null;
  account_to: string | null;
  amount: number;
  day: number;
  /** AAAA-MM-DD do próximo lançamento. */
  next_on: string;
};

/** Limite mensal por código de categoria de saída. */
export type Budgets = Record<string, number>;

export type Planning = { budgets: Budgets; recurring: RecurringEntry[] };

const dateInMonth = (month: string, day: number) => {
  const [year, number] = month.split('-').map(Number);
  const lastDay = new Date(year, number, 0).getDate();
  return `${month}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
};

/**
 * Primeiro vencimento depois da movimentação original. Um lançamento antigo
 * não preenche os meses que já passaram: a repetição começa de hoje em diante.
 */
export function firstRecurrence(occurredOn: string, today: string): string {
  const day = Number(occurredOn.slice(8));
  let month = shiftMonth(monthKey(occurredOn), 1);
  if (month < monthKey(today)) month = monthKey(today);
  const candidate = dateInMonth(month, day);
  return candidate < today ? dateInMonth(shiftMonth(month, 1), day) : candidate;
}

export type CategorySpending = {
  category: string;
  label: string;
  value: number;
  /** Limite do mês, quando definido. */
  budget: number | null;
  /** Parte do limite já usada (1 = 100%). */
  used: number | null;
};

/**
 * Saídas do mês por categoria, da maior para a menor. Categoria com limite
 * aparece mesmo sem gasto, para o limite continuar visível e editável.
 */
export function spendingByCategory(entries: FinancialEntry[], month: string, budgets: Budgets = {}): CategorySpending[] {
  const totals = new Map<string, number>(Object.keys(budgets).map((category) => [category, 0]));
  for (const entry of entries) {
    if (entry.type !== 'expense' || isInternalMove(entry) || monthKey(entry.occurred_on) !== month) continue;
    totals.set(entry.category, (totals.get(entry.category) ?? 0) + entry.amount);
  }
  return [...totals.entries()]
    .map(([category, value]) => {
      const budget = budgets[category] ?? null;
      return { category, label: categoryLabel('expense', category), value, budget, used: budget ? value / budget : null };
    })
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, 'pt-BR'));
}

/** Categorias de saída que ainda podem ganhar limite. */
export const categoriesWithoutBudget = (budgets: Budgets) =>
  EXPENSE_CATEGORIES.filter(({ value }) => value !== 'adjustment' && budgets[value] == null);

const expensesUntil = (entries: FinancialEntry[], month: string, lastDay: number) => {
  let total = 0;
  for (const entry of entries) {
    if (entry.type !== 'expense' || isInternalMove(entry) || monthKey(entry.occurred_on) !== month) continue;
    if (Number(entry.occurred_on.slice(8)) <= lastDay) total += entry.amount;
  }
  return total;
};

/**
 * Quanto se gastou a mais (positivo) ou a menos que no mês anterior. No mês
 * atual os dois lados param no dia de hoje: comparar um mês pela metade com
 * outro inteiro sempre pareceria economia. `null` sem gastos no mês anterior.
 */
export function compareExpenses(
  entries: FinancialEntry[],
  month: string,
  today: string,
): { difference: number; previousMonth: string; untilDay: number | null } | null {
  if (month > monthKey(today)) return null;
  const untilDay = month === monthKey(today) ? Number(today.slice(8)) : null;
  const previousMonth = shiftMonth(month, -1);
  const previous = expensesUntil(entries, previousMonth, untilDay ?? 31);
  if (!(previous > 0)) return null;
  return { difference: expensesUntil(entries, month, untilDay ?? 31) - previous, previousMonth, untilDay };
}
