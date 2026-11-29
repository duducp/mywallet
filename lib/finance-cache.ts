import type { FinancialEntry } from '@/lib/finance';

// Cache em memória separado do cache da carteira: gravar lançamentos não
// pode apagar as movimentações financeiras.
let entries: FinancialEntry[] | null = null;
let atualizadoEm = 0;

/** Janela em que o cache evita uma nova busca ao montar a tela. */
export const FRESCOR_CACHE_MS = 60_000;

export const readFinanceCache = () => entries;

export const financeCacheFresco = () =>
  entries != null && Date.now() - atualizadoEm < FRESCOR_CACHE_MS;

export const writeFinanceCache = (novas: FinancialEntry[]) => {
  entries = novas;
  atualizadoEm = Date.now();
};

export const clearFinanceCache = () => {
  entries = null;
  atualizadoEm = 0;
};
