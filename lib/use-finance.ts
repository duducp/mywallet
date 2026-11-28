'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { FinancialEntry } from '@/lib/finance';
import { fetchFinancialEntries } from '@/lib/finance-data';
import { readFinanceCache, writeFinanceCache } from '@/lib/finance-cache';
import { registrarAtualizacao } from '@/lib/atualizar';
import { useToast } from '@/components/ui/toast';

// Movimentações financeiras: busca, cache, realtime e recarga manual.
export function useFinancialEntries() {
  const { mostrar } = useToast();
  const [entries, setEntries] = useState<FinancialEntry[]>(() => readFinanceCache() ?? []);
  const [loading, setLoading] = useState(() => !readFinanceCache());
  const [loadError, setLoadError] = useState(false);
  const [version, setVersion] = useState(0);

  const reload = useCallback(async (withSkeleton = false) => {
    if (withSkeleton) setLoading(true);
    setLoadError(false);
    try {
      const lista = await fetchFinancialEntries();
      setEntries(lista);
      writeFinanceCache(lista);
      setVersion((n) => n + 1);
    } catch (e) {
      setLoadError(true);
      mostrar('Erro ao carregar movimentações: ' + (e as Error).message, 'erro');
    } finally {
      setLoading(false);
    }
  }, [mostrar]);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => registrarAtualizacao(() => reload()), [reload]);

  useEffect(() => {
    const atualizar = () => { void reload(); };
    window.addEventListener('mywallet:atualizar-dados', atualizar);
    return () => window.removeEventListener('mywallet:atualizar-dados', atualizar);
  }, [reload]);

  useEffect(() => {
    let cancelado = false;
    let debounce: number | undefined;

    const agendar = () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => {
        if (!cancelado) void reload();
      }, 700);
    };

    // Tópico novo por execução: `supabase.channel()` reaproveita um canal com o
    // mesmo nome, e o hook pode estar montado em várias telas ao mesmo tempo.
    const topico = `mywallet-finance-${Math.random().toString(36).slice(2)}`;
    const canal = supabase.channel(topico);
    supabase.auth.getSession().then(({ data }) => {
      if (cancelado) return;
      const uid = data.session?.user.id;
      const filtro = uid ? { filter: `user_id=eq.${uid}` } : {};
      canal
        .on('postgres_changes', { event: '*', schema: 'public', table: 'financial_entries', ...filtro }, agendar)
        .subscribe();
    });

    return () => {
      cancelado = true;
      window.clearTimeout(debounce);
      void supabase.removeChannel(canal);
    };
  }, [reload]);

  useEffect(() => {
    const atualizar = () => {
      if (document.visibilityState !== 'visible') return;
      void reload();
    };
    const timer = window.setInterval(atualizar, 60_000);
    document.addEventListener('visibilitychange', atualizar);
    window.addEventListener('focus', atualizar);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', atualizar);
      window.removeEventListener('focus', atualizar);
    };
  }, [reload]);

  return { entries, loading, loadError, version, reload };
}
