'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchComSessao } from '@/lib/api';
import type { PontoPreco } from '@/lib/historico-carteira';

type Cache = { expira: number; precos: PontoPreco[] };

const TTL_MS = 10 * 60_000;
const cache = new Map<string, Cache>();
const emVoo = new Map<string, Promise<PontoPreco[] | null>>();

async function buscarSerie(id: string, dias: number): Promise<PontoPreco[] | null> {
  const chave = `${id}:${dias}`;
  const guardada = cache.get(chave);
  if (guardada && guardada.expira > Date.now()) return guardada.precos;

  const pendente = emVoo.get(chave);
  if (pendente) return pendente;

  const promessa = (async () => {
    try {
      const r = await fetchComSessao(`/api/coingecko/market-chart?id=${encodeURIComponent(id)}&dias=${dias}`);
      if (!r.ok) return null;
      const j = await r.json();
      const precos: PontoPreco[] = Array.isArray(j?.precos) ? j.precos : [];
      if (precos.length < 2) return null;
      cache.set(chave, { expira: Date.now() + TTL_MS, precos });
      return precos;
    } catch {
      return null;
    } finally {
      emVoo.delete(chave);
    }
  })();

  emVoo.set(chave, promessa);
  return promessa;
}

// A CoinGecko só aceita estes recortes; "Total" usa 365 dias quando precisa.
function diasDaApi(dias: number): number {
  if (dias <= 1) return 1;
  if (dias <= 7) return 7;
  if (dias <= 30) return 30;
  if (dias <= 90) return 90;
  return 365;
}

/**
 * Série de preços por símbolo. Reaproveita o cache em memória ao alternar
 * período, ativo ou voltar para a tela.
 */
export function useSeriesPrecos(
  idsPorSimbolo: Map<string, string>,
  dias: number,
): {
  series: Map<string, PontoPreco[]>;
  carregando: boolean;
  falhou: boolean;
  recarregar: () => void;
} {
  const diasApi = diasDaApi(dias);
  const chave = useMemo(
    () => `${diasApi}#${[...idsPorSimbolo.entries()].sort().map(([s, id]) => `${s}:${id}`).join('|')}`,
    [diasApi, idsPorSimbolo],
  );

  const idsRef = useRef(idsPorSimbolo);
  idsRef.current = idsPorSimbolo;
  const [versao, setVersao] = useState(0);
  const [estado, setEstado] = useState<{
    chave: string;
    series: Map<string, PontoPreco[]>;
    carregando: boolean;
    falhou: boolean;
  }>({ chave: '', series: new Map(), carregando: true, falhou: false });

  useEffect(() => {
    let vivo = true;
    const entradas = [...idsRef.current.entries()];

    if (!entradas.length) {
      setEstado({ chave, series: new Map(), carregando: false, falhou: false });
      return;
    }

    setEstado((atual) => ({ ...atual, carregando: true, falhou: false }));

    (async () => {
      const resultados = await Promise.all(
        entradas.map(async ([simbolo, id]) => [simbolo, await buscarSerie(id, diasApi)] as const),
      );
      if (!vivo) return;

      const series = new Map<string, PontoPreco[]>();
      let falhou = false;
      for (const [simbolo, precos] of resultados) {
        if (precos) series.set(simbolo, precos);
        else falhou = true;
      }
      setEstado({ chave, series, carregando: false, falhou });
    })();

    return () => { vivo = false; };
  }, [chave, diasApi, versao]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  // Enquanto a chave nova não chega, segue mostrando a série anterior para
  // não piscar o gráfico a cada troca de período.
  return {
    series: estado.series,
    carregando: estado.chave !== chave || estado.carregando,
    falhou: estado.chave === chave && estado.falhou,
    recarregar,
  };
}
