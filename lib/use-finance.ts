'use client';

import { useState } from 'react';
import type { FinancialEntry } from '@/lib/finance';
import { fetchFinancialEntries } from '@/lib/finance-data';
import { financeCacheFresco, readFinanceCache, writeFinanceCache } from '@/lib/finance-cache';
import { useCargaRemota } from '@/lib/use-carga-remota';

const TABELAS_DINHEIRO = [{ table: 'financial_entries', onlyUser: true }];

// Movimentações financeiras: busca, cache, realtime e recarga manual.
// `silencioso` evita toast em telas que só usam o saldo (ex.: Home).
export function useFinancialEntries({ silencioso = false }: { silencioso?: boolean } = {}) {
  const [entries, setEntries] = useState<FinancialEntry[]>(() => readFinanceCache() ?? []);
  const { carregando, erroCarga, carregar } = useCargaRemota({
    buscar: fetchFinancialEntries,
    aplicar: (lista) => {
      setEntries(lista);
      writeFinanceCache(lista);
    },
    tabelas: TABELAS_DINHEIRO,
    carregadoDoCache: !!readFinanceCache(),
    pularCargaInicial: financeCacheFresco(),
    mensagemErro: silencioso ? null : 'Erro ao carregar movimentações',
  });

  return { entries, loading: carregando, loadError: erroCarga, reload: carregar };
}
