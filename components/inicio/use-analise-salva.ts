'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { buscarAnaliseSalva, type AnaliseMercado } from '@/lib/analise';

/**
 * Última análise salva, relida a cada 5 min e no pull-to-refresh/online (a
 * Edge Function `analises` atualiza a tabela de hora em hora). `nova` guarda a
 * análise que mudou com a Home aberta, para o diálogo de aviso.
 */
export function useAnaliseSalva() {
  const [analise, setAnalise] = useState<AnaliseMercado | null>(null);
  const [nova, setNova] = useState<AnaliseMercado | null>(null);
  const [carregando, setCarregando] = useState(true);
  const geradoRef = useRef<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const salva = await buscarAnaliseSalva().catch(() => null);
      if (!salva) return;
      setAnalise(salva);
      const anterior = geradoRef.current;
      if (anterior && salva.geradoEm !== anterior) setNova(salva);
      geradoRef.current = salva.geradoEm;
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
    const timer = window.setInterval(() => { void carregar(); }, 5 * 60_000);
    return () => window.clearInterval(timer);
  }, [carregar]);

  useEffect(() => {
    const atualizar = () => { void carregar(); };
    window.addEventListener('mywallet:atualizar-dados', atualizar);
    return () => window.removeEventListener('mywallet:atualizar-dados', atualizar);
  }, [carregar]);

  return { analise, nova, carregando, descartarNova: () => setNova(null) };
}
