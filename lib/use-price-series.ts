'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchComSessao } from '@/lib/api';
import type { PricePoint } from '@/lib/wallet-history';

type Cache = { expiresAt: number; prices: PricePoint[] };

const TTL_MS = 10 * 60_000;
const cache = new Map<string, Cache>();
const inFlight = new Map<string, Promise<PricePoint[] | null>>();

async function fetchSeries(id: string, days: number): Promise<PricePoint[] | null> {
  const itemKey = `${id}:${days}`;
  const stored = cache.get(itemKey);
  if (stored && stored.expiresAt > Date.now()) return stored.prices;

  const pending = inFlight.get(itemKey);
  if (pending) return pending;

  const promise = (async () => {
    try {
      const r = await fetchComSessao(`/api/coingecko/market-chart?id=${encodeURIComponent(id)}&days=${days}`);
      if (!r.ok) return null;
      const j = await r.json();
      const prices: PricePoint[] = Array.isArray(j?.precos) ? j.precos : [];
      if (prices.length < 2) return null;
      cache.set(itemKey, { expiresAt: Date.now() + TTL_MS, prices });
      return prices;
    } catch {
      return null;
    } finally {
      inFlight.delete(itemKey);
    }
  })();

  inFlight.set(itemKey, promise);
  return promise;
}

// A CoinGecko só aceita estes recortes; "Total" usa 365 dias quando precisa.
function daysForApi(days: number): number {
  if (days <= 1) return 1;
  if (days <= 7) return 7;
  if (days <= 30) return 30;
  if (days <= 90) return 90;
  return 365;
}

/**
 * Série de preços por símbolo. Reaproveita o cache em memória ao alternar
 * período, ativo ou voltar para a tela.
 */
export function usePriceSeries(
  idsBySymbol: Map<string, string>,
  days: number,
): {
  series: Map<string, PricePoint[]>;
  loading: boolean;
  failed: boolean;
  reload: () => void;
} {
  const apiDays = daysForApi(days);
  const itemKey = useMemo(
    () => `${apiDays}#${[...idsBySymbol.entries()].sort().map(([s, id]) => `${s}:${id}`).join('|')}`,
    [apiDays, idsBySymbol],
  );

  const idsRef = useRef(idsBySymbol);
  idsRef.current = idsBySymbol;
  const [version, setVersao] = useState(0);
  const [state, setEstado] = useState<{
    itemKey: string;
    series: Map<string, PricePoint[]>;
    loading: boolean;
    failed: boolean;
  }>({ itemKey: '', series: new Map(), loading: true, failed: false });

  useEffect(() => {
    let alive = true;
    const incomes = [...idsRef.current.entries()];

    if (!incomes.length) {
      setEstado({ itemKey, series: new Map(), loading: false, failed: false });
      return;
    }

    setEstado((current) => ({ ...current, loading: true, failed: false }));

    (async () => {
      const results = await Promise.all(
        incomes.map(async ([symbol, id]) => [symbol, await fetchSeries(id, apiDays)] as const),
      );
      if (!alive) return;

      const series = new Map<string, PricePoint[]>();
      let failed = false;
      for (const [symbol, prices] of results) {
        if (prices) series.set(symbol, prices);
        else failed = true;
      }
      setEstado({ itemKey, series, loading: false, failed });
    })();

    return () => { alive = false; };
  }, [itemKey, apiDays, version]);

  const reload = useCallback(() => setVersao((v) => v + 1), []);

  // Enquanto a chave nova não chega, segue mostrando a série anterior para
  // não piscar o gráfico a cada troca de período.
  return {
    series: state.series,
    loading: state.itemKey !== itemKey || state.loading,
    failed: state.itemKey === itemKey && state.failed,
    reload,
  };
}
