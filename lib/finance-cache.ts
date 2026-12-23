import type { FinancialEntry } from '@/lib/finance';
import { criarCacheMemoria } from '@/lib/cache-memoria';

// Cache separado do cache da carteira: gravar lançamentos não pode apagar as
// movimentações financeiras. Recente (troca de tela), evita baixar tudo de novo.
const cache = criarCacheMemoria<FinancialEntry[]>(60_000);

export const readFinanceCache = cache.ler;
export const writeFinanceCache = cache.gravar;
export const financeCacheFresco = cache.fresco;
export const clearFinanceCache = cache.limpar;
