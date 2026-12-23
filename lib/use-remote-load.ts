'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAutoRefresh, type Subscription } from '@/lib/use-auto-refresh';
import { useToast } from '@/components/ui/toast';

/**
 * Busca remota com o que as telas de dados repetiam: só a última resposta
 * vale (realtime, foco e intervalo podem disparar juntos), loading/erro,
 * toast opcional e revalidação por useAutoRefresh.
 */
export function useRemoteLoad<T>({ fetchData, apply, tables, loadedFromCache, skipInitialLoad = false, errorMessage }: {
  fetchData: () => Promise<T>;
  /** Grava o resultado no estado e no cache da tela. */
  apply: (payloadData: T) => void;
  tables: Subscription[];
  /** Já há dados (do cache) para mostrar sem skeleton. */
  loadedFromCache: boolean;
  /** Cache recente: não busca ao montar; realtime, foco e intervalo revalidam. */
  skipInitialLoad?: boolean;
  /** Prefixo do toast de erro; null não mostra toast. */
  errorMessage: string | null;
}) {
  const { show } = useToast();
  const [loading, setCarregando] = useState(!loadedFromCache);
  const [loadError, setErroCarga] = useState(false);
  const requestRef = useRef(0);
  // Refs: quem chama passa funções novas a cada render, e `carregar` precisa
  // ser estável para não reassinar o realtime.
  const fetchRef = useRef(fetchData);
  const applyRef = useRef(apply);
  fetchRef.current = fetchData;
  applyRef.current = apply;

  const load = useCallback(async (withSkeleton = false) => {
    const id = ++requestRef.current;
    if (withSkeleton) setCarregando(true);
    setErroCarga(false);
    try {
      const payloadData = await fetchRef.current();
      if (id !== requestRef.current) return;
      applyRef.current(payloadData);
    } catch (e) {
      if (id !== requestRef.current) return;
      setErroCarga(true);
      if (errorMessage != null) show(`${errorMessage}: ${(e as Error).message}`, 'erro');
    } finally {
      if (id === requestRef.current) setCarregando(false);
    }
  }, [show, errorMessage]);

  // Resposta atrasada não pode tocar em estado nem em toast depois da saída.
  useEffect(() => () => { requestRef.current += 1; }, []);

  const skipRef = useRef(skipInitialLoad);
  useEffect(() => {
    if (skipRef.current) return;
    void load();
  }, [load]);

  useAutoRefresh(useCallback(() => { void load(); }, [load]), tables);

  return { loading, loadError, load };
}
