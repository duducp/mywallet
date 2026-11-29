'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { FinancialEntry } from '@/lib/finance';
import { fetchFinancialEntries } from '@/lib/finance-data';
import { financeCacheFresco, readFinanceCache, writeFinanceCache } from '@/lib/finance-cache';
import { useAutoRefresh } from '@/lib/use-auto-refresh';
import { useToast } from '@/components/ui/toast';

// Movimentações financeiras: busca, cache, realtime e recarga manual.
// `silencioso` evita toast em telas que só usam o saldo (ex.: Home).
export function useFinancialEntries({ silencioso = false }: { silencioso?: boolean } = {}) {
  const { mostrar } = useToast();
  const [entries, setEntries] = useState<FinancialEntry[]>(() => readFinanceCache() ?? []);
  const [loading, setLoading] = useState(() => !readFinanceCache());
  const [loadError, setLoadError] = useState(false);
  const requisicaoRef = useRef(0);

  const reload = useCallback(async (withSkeleton = false) => {
    const id = ++requisicaoRef.current;
    if (withSkeleton) setLoading(true);
    setLoadError(false);
    try {
      const lista = await fetchFinancialEntries();
      // Realtime, foco e intervalo podem disparar juntos: só a última resposta vale.
      if (id !== requisicaoRef.current) return;
      setEntries(lista);
      writeFinanceCache(lista);
    } catch (e) {
      if (id !== requisicaoRef.current) return;
      setLoadError(true);
      if (!silencioso) mostrar('Erro ao carregar movimentações: ' + (e as Error).message, 'erro');
    } finally {
      if (id === requisicaoRef.current) setLoading(false);
    }
  }, [mostrar, silencioso]);

  // Resposta atrasada não pode tocar em estado depois da saída.
  useEffect(() => () => { requisicaoRef.current += 1; }, []);

  // Cache recente (troca de tela) evita baixar tudo de novo; realtime, foco
  // e o intervalo continuam revalidando.
  useEffect(() => {
    if (financeCacheFresco()) return;
    void reload();
  }, [reload]);

  useAutoRefresh(
    useCallback(() => { void reload(); }, [reload]),
    [{ table: 'financial_entries', onlyUser: true }],
  );

  return { entries, loading, loadError, reload };
}
