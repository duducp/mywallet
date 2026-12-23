'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MOEDAS } from '@/lib/util';
import { fetchComSessao } from '@/lib/api';
import { registrarAtualizacao } from '@/lib/atualizar';

// Ativos sempre presentes na faixa de preços, além dos que estão em carteira.
export const DESTAQUES = ['BTC', 'ETH', 'XAUT', 'USDT', 'SOL'] as const;

export type PrecoDestaque = { preco: number; variacao: number | null };

/**
 * Preços dos destaques da faixa (dados de mercado, mesmo sem o ativo em
 * carteira). Revalida a cada 5 min, no pull-to-refresh/online e quando a
 * carteira muda (`versao`), com folga de 30 s entre chamadas à CoinGecko.
 */
export function usePrecosDestaque(versao: number) {
  const [precos, setPrecos] = useState<Record<string, PrecoDestaque>>({});
  const ultimoDestaqueRef = useRef(0);
  const buscarDestaques = useCallback(async () => {
    ultimoDestaqueRef.current = Date.now();
    const ids = DESTAQUES.map((s) => MOEDAS[s]?.id).filter(Boolean) as string[];
    try {
      const r = await fetchComSessao(`/api/coingecko/prices?ids=${ids.join(',')}`);
      if (!r.ok) return;
      const j = await r.json();
      const proximo: Record<string, PrecoDestaque> = {};
      for (const s of DESTAQUES) {
        const id = MOEDAS[s]?.id;
        if (!id) continue;
        const preco = Number(j[id]?.brl);
        const variacao = Number(j[id]?.brl_24h_change);
        if (isFinite(preco) && preco > 0) {
          proximo[s] = { preco, variacao: isFinite(variacao) ? variacao : null };
        }
      }
      setPrecos(proximo);
    } catch {
      // Sem preços extras: a faixa segue com os ativos em carteira.
    }
  }, []);

  useEffect(() => {
    void buscarDestaques();
    const timer = window.setInterval(buscarDestaques, 5 * 60_000);
    return () => window.clearInterval(timer);
  }, [buscarDestaques]);

  useEffect(() => registrarAtualizacao(buscarDestaques), [buscarDestaques]);

  // Realtime/60s também revalida os destaques, com folga de 30 s.
  useEffect(() => {
    if (!versao) return;
    if (Date.now() - ultimoDestaqueRef.current < 30_000) return;
    void buscarDestaques();
  }, [versao, buscarDestaques]);

  useEffect(() => {
    const atualizar = () => { void buscarDestaques(); };
    window.addEventListener('mywallet:atualizar-dados', atualizar);
    return () => window.removeEventListener('mywallet:atualizar-dados', atualizar);
  }, [buscarDestaques]);

  return precos;
}
