import type { FinancialEntry } from '@/lib/finance';

// Cache em memória separado do cache da carteira: gravar lançamentos não
// pode apagar as movimentações financeiras.
let entries: FinancialEntry[] | null = null;

export const readFinanceCache = () => entries;
export const writeFinanceCache = (novas: FinancialEntry[]) => { entries = novas; };
export const clearFinanceCache = () => { entries = null; };
