import type { FinancialEntry } from '@/lib/finance';
import { createMemoryCache } from '@/lib/memory-cache';

// Cache separado do cache da carteira: gravar lançamentos não pode apagar as
// movimentações financeiras. Recente (troca de tela), evita baixar tudo de novo.
const cache = createMemoryCache<FinancialEntry[]>(60_000);

export const readFinanceCache = cache.read;
export const writeFinanceCache = cache.write;
export const financeCacheFresco = cache.fresh;
export const clearFinanceCache = cache.clear;
