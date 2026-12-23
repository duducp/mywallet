'use client';

import { useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Quote, Transaction } from '@/lib/wallet';
import { fetchQuotes, fetchTransactions } from '@/lib/transactions-data';
import { calculateWallet } from '@/lib/wallet';
import { saveCache, readCache } from '@/lib/cache';
import { useRemoteLoad } from '@/lib/use-remote-load';
import { COINS } from '@/lib/util';
import { assetIdsOf } from '@/lib/wallet-history';
import { usePriceSeries } from '@/lib/use-price-series';

const WALLET_TABLES = [{ table: 'lancamentos', onlyUser: true }, { table: 'precos_mercado' }];

async function fetchWalletData() {
  const [transactions, quotes, lastItem] = await Promise.all([
    fetchTransactions(),
    fetchQuotes(),
    supabase
      .from('precos_mercado')
      .select('atualizado_em')
      .order('atualizado_em', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  return { transactions, quotes, updatedAt: lastItem.data?.atualizado_em ? String(lastItem.data.atualizado_em) : null };
}

// Dados compartilhados por Início e Carteira: busca, cache em memória,
// realtime, recarga por foco e cálculo das posições.
export function useWalletData() {
  const [transactions, setLancs] = useState<Transaction[]>(() => readCache()?.transactions ?? []);
  const [quotes, setCots] = useState<Quote[]>(() => readCache()?.quotes ?? []);
  const [updatedAt, setAtualizadoEm] = useState<string | null>(null);
  const [version, setVersao] = useState(0);

  const { loading, loadError, load } = useRemoteLoad({
    fetchData: fetchWalletData,
    apply: (payloadData) => {
      if (payloadData.updatedAt) setAtualizadoEm(payloadData.updatedAt);
      setLancs(payloadData.transactions);
      setCots(payloadData.quotes);
      setVersao((n) => n + 1);
      saveCache(payloadData.transactions, payloadData.quotes);
    },
    tables: WALLET_TABLES,
    loadedFromCache: !!readCache(),
    errorMessage: 'Erro ao carregar',
  });

  const { positions, result } = useMemo(() => calculateWallet(transactions, quotes), [transactions, quotes]);
  const assetIds = useMemo(
    () => assetIdsOf(positions, transactions, quotes, COINS),
    [positions, transactions, quotes],
  );
  const { series: series7d } = usePriceSeries(assetIds, 7);

  return {
    transactions,
    quotes,
    posicoes: positions,
    result,
    updatedAt,
    assetIds,
    series7d,
    loading,
    loadError,
    version,
    load,
  };
}
