'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { COINS } from '@/lib/util';
import { fetchComSessao } from '@/lib/api';
import { registerRefresh } from '@/lib/refresh';

// Ativos sempre presentes na faixa de preços, além dos que estão em carteira.
export const FEATURED = ['BTC', 'ETH', 'XAUT', 'USDT', 'SOL'] as const;

export type FeaturedPrice = { price: number; variation: number | null };

/**
 * Preços dos destaques da faixa (dados de mercado, mesmo sem o ativo em
 * carteira). Revalida a cada 5 min, no pull-to-refresh/online e quando a
 * carteira muda (`versao`), com folga de 30 s entre chamadas à CoinGecko.
 */
export function useFeaturedPrices(version: number) {
  const [prices, setPrecos] = useState<Record<string, FeaturedPrice>>({});
  const lastFeaturedRef = useRef(0);
  const fetchFeatured = useCallback(async () => {
    lastFeaturedRef.current = Date.now();
    const ids = FEATURED.map((s) => COINS[s]?.id).filter(Boolean) as string[];
    try {
      const r = await fetchComSessao(`/api/coingecko/prices?ids=${ids.join(',')}`);
      if (!r.ok) return;
      const j = await r.json();
      const nextValue: Record<string, FeaturedPrice> = {};
      for (const s of FEATURED) {
        const id = COINS[s]?.id;
        if (!id) continue;
        const price = Number(j[id]?.brl);
        const variation = Number(j[id]?.brl_24h_change);
        if (isFinite(price) && price > 0) {
          nextValue[s] = { price, variation: isFinite(variation) ? variation : null };
        }
      }
      setPrecos(nextValue);
    } catch {
      // Sem preços extras: a faixa segue com os ativos em carteira.
    }
  }, []);

  useEffect(() => {
    void fetchFeatured();
    const timer = window.setInterval(fetchFeatured, 5 * 60_000);
    return () => window.clearInterval(timer);
  }, [fetchFeatured]);

  useEffect(() => registerRefresh(fetchFeatured), [fetchFeatured]);

  // Realtime/60s também revalida os destaques, com folga de 30 s.
  useEffect(() => {
    if (!version) return;
    if (Date.now() - lastFeaturedRef.current < 30_000) return;
    void fetchFeatured();
  }, [version, fetchFeatured]);

  useEffect(() => {
    const refresh = () => { void fetchFeatured(); };
    window.addEventListener('mywallet:refresh-data', refresh);
    return () => window.removeEventListener('mywallet:refresh-data', refresh);
  }, [fetchFeatured]);

  return prices;
}
