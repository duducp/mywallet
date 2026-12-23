'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAutoRefresh, type Subscription } from '@/lib/use-auto-refresh';
import { useToast } from '@/components/ui/toast';

/**
 * Busca remota com o que as telas de dados repetiam: só a última resposta
 * vale (realtime, foco e intervalo podem disparar juntos), loading/erro,
 * toast opcional e revalidação por useAutoRefresh.
 */
export function useCargaRemota<T>({ buscar, aplicar, tabelas, carregadoDoCache, pularCargaInicial = false, mensagemErro }: {
  buscar: () => Promise<T>;
  /** Grava o resultado no estado e no cache da tela. */
  aplicar: (dados: T) => void;
  tabelas: Subscription[];
  /** Já há dados (do cache) para mostrar sem skeleton. */
  carregadoDoCache: boolean;
  /** Cache recente: não busca ao montar; realtime, foco e intervalo revalidam. */
  pularCargaInicial?: boolean;
  /** Prefixo do toast de erro; null não mostra toast. */
  mensagemErro: string | null;
}) {
  const { mostrar } = useToast();
  const [carregando, setCarregando] = useState(!carregadoDoCache);
  const [erroCarga, setErroCarga] = useState(false);
  const requisicaoRef = useRef(0);
  // Refs: quem chama passa funções novas a cada render, e `carregar` precisa
  // ser estável para não reassinar o realtime.
  const buscarRef = useRef(buscar);
  const aplicarRef = useRef(aplicar);
  buscarRef.current = buscar;
  aplicarRef.current = aplicar;

  const carregar = useCallback(async (comSkeleton = false) => {
    const id = ++requisicaoRef.current;
    if (comSkeleton) setCarregando(true);
    setErroCarga(false);
    try {
      const dados = await buscarRef.current();
      if (id !== requisicaoRef.current) return;
      aplicarRef.current(dados);
    } catch (e) {
      if (id !== requisicaoRef.current) return;
      setErroCarga(true);
      if (mensagemErro != null) mostrar(`${mensagemErro}: ${(e as Error).message}`, 'erro');
    } finally {
      if (id === requisicaoRef.current) setCarregando(false);
    }
  }, [mostrar, mensagemErro]);

  // Resposta atrasada não pode tocar em estado nem em toast depois da saída.
  useEffect(() => () => { requisicaoRef.current += 1; }, []);

  const pularRef = useRef(pularCargaInicial);
  useEffect(() => {
    if (pularRef.current) return;
    void carregar();
  }, [carregar]);

  useAutoRefresh(useCallback(() => { void carregar(); }, [carregar]), tabelas);

  return { carregando, erroCarga, carregar };
}
