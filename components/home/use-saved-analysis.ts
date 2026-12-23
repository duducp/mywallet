'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSavedAnalysis, type MarketAnalysis } from '@/lib/analysis';

/**
 * Última análise salva, relida a cada 5 min e no pull-to-refresh/online (a
 * Edge Function `analises` atualiza a tabela de hora em hora). `nova` guarda a
 * análise que mudou com a Home aberta, para o diálogo de aviso.
 */
export function useSavedAnalysis() {
  const [analysis, setAnalise] = useState<MarketAnalysis | null>(null);
  const [newItem, setNova] = useState<MarketAnalysis | null>(null);
  const [loading, setCarregando] = useState(true);
  const generatedRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const savedItem = await fetchSavedAnalysis().catch(() => null);
      if (!savedItem) return;
      setAnalise(savedItem);
      const previous = generatedRef.current;
      if (previous && savedItem.geradoEm !== previous) setNova(savedItem);
      generatedRef.current = savedItem.geradoEm;
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { void load(); }, 5 * 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const refresh = () => { void load(); };
    window.addEventListener('mywallet:refresh-data', refresh);
    return () => window.removeEventListener('mywallet:refresh-data', refresh);
  }, [load]);

  return { analysis, newItem, loading, dismissNew: () => setNova(null) };
}
