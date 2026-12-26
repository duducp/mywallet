'use client';

import { useState } from 'react';
import type { FinancialEntry } from '@/lib/finance';
import { fetchFinancialEntries } from '@/lib/finance-data';
import { postRecurringEntries } from '@/lib/planning-data';
import { financeCacheFresco, readFinanceCache, writeFinanceCache } from '@/lib/finance-cache';
import { useRemoteLoad } from '@/lib/use-remote-load';

// Compra ou venda de cripto com conta também muda o saldo em dinheiro.
const MONEY_TABLES = [
  { table: 'financial_entries', onlyUser: true },
  { table: 'lancamentos', onlyUser: true },
];

// Movimentações financeiras: busca, cache, realtime e recarga manual.
// `silencioso` evita toast em telas que só usam o saldo (ex.: Home).
export function useFinancialEntries({ silent = false }: { silent?: boolean } = {}) {
  const [entries, setEntries] = useState<FinancialEntry[]>(() => readFinanceCache() ?? []);
  const { loading, loadError, load } = useRemoteLoad({
    // Primeiro lança o que venceu, para a lista já vir completa.
    fetchData: async () => {
      await postRecurringEntries();
      return fetchFinancialEntries();
    },
    apply: (list) => {
      setEntries(list);
      writeFinanceCache(list);
    },
    tables: MONEY_TABLES,
    loadedFromCache: !!readFinanceCache(),
    skipInitialLoad: financeCacheFresco(),
    errorMessage: silent ? null : 'Erro ao carregar movimentações',
  });

  return { entries, loading, loadError, reload: load };
}
