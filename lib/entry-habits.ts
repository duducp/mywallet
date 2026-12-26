import type { FinancialEntry } from '@/lib/finance';

/** O que a pessoa mais usa, para o formulário começar quase pronto. */
export type EntryHabits = {
  /** Contas já usadas, da mais para a menos frequente. */
  accounts: string[];
  /** Conta da última movimentação registrada. */
  lastAccount: string;
  /** Quantas vezes cada categoria foi usada, por `tipo:categoria`. */
  categoryUses: Record<string, number>;
};

export const EMPTY_HABITS: EntryHabits = { accounts: [], lastAccount: '', categoryUses: {} };

export function habitsOf(
  rows: Pick<FinancialEntry, 'type' | 'category' | 'account' | 'account_to' | 'created_at'>[],
): EntryHabits {
  const accountUses = new Map<string, number>();
  const categoryUses: Record<string, number> = {};
  let lastAccount = '';
  let lastAt = '';
  for (const row of rows) {
    for (const account of [row.account, row.account_to]) {
      if (account?.trim()) accountUses.set(account, (accountUses.get(account) ?? 0) + 1);
    }
    if (row.account?.trim() && row.created_at > lastAt) {
      lastAt = row.created_at;
      lastAccount = row.account;
    }
    const key = `${row.type}:${row.category}`;
    categoryUses[key] = (categoryUses[key] ?? 0) + 1;
  }
  return {
    accounts: [...accountUses.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
      .map(([account]) => account),
    lastAccount,
    categoryUses,
  };
}

/** Categorias mais usadas primeiro; empate mantém a ordem original e “Outros” fecha. */
export function byUse<T extends { value: string }>(options: T[], type: string, habits: EntryHabits): T[] {
  const uses = (option: T) => (option.value === 'other' ? -1 : habits.categoryUses[`${type}:${option.value}`] ?? 0);
  return [...options].sort((a, b) => uses(b) - uses(a));
}
