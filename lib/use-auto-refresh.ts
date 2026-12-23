'use client';

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { registrarAtualizacao } from '@/lib/atualizar';

export type Subscription = { table: string; onlyUser?: boolean };

/**
 * Mantém a tela sincronizada: realtime, evento global de atualização,
 * pull-to-refresh e fallback por foco/visibilidade/cada 60 s.
 */
export function useAutoRefresh(reload: () => void, subscriptions: Subscription[]) {
  const subscriptionsKey = JSON.stringify(subscriptions);

  useEffect(() => registrarAtualizacao(reload), [reload]);

  useEffect(() => {
    window.addEventListener('mywallet:atualizar-dados', reload);
    return () => window.removeEventListener('mywallet:atualizar-dados', reload);
  }, [reload]);

  useEffect(() => {
    let cancelado = false;
    let debounce: number | undefined;

    const agendar = () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => {
        if (!cancelado) reload();
      }, 700);
    };

    // Tópico novo por execução: `supabase.channel()` reaproveita um canal com o
    // mesmo nome, e no StrictMode o anterior ainda pode estar saindo.
    const topic = `mywallet-tempo-real-${Math.random().toString(36).slice(2)}`;
    const channel = supabase.channel(topic);

    supabase.auth.getSession().then(({ data }) => {
      if (cancelado) return;
      const uid = data.session?.user.id;
      for (const { table, onlyUser } of JSON.parse(subscriptionsKey) as Subscription[]) {
        const filter = onlyUser && uid ? { filter: `user_id=eq.${uid}` } : {};
        channel.on('postgres_changes', { event: '*', schema: 'public', table, ...filter }, agendar);
      }
      channel.subscribe();
    });

    return () => {
      cancelado = true;
      window.clearTimeout(debounce);
      void supabase.removeChannel(channel);
    };
  }, [reload, subscriptionsKey]);

  // Fallback quando o Realtime não estiver disponível.
  useEffect(() => {
    const atualizar = () => {
      if (document.visibilityState !== 'visible') return;
      reload();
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
}
