'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { buscarCotacoes, buscarLancamentos, supabase, type Cotacao, type Lancamento } from '@/lib/supabase';
import { calcularCarteira } from '@/lib/carteira';
import { guardarCache, lerCache } from '@/lib/cache';
import { registrarAtualizacao } from '@/lib/atualizar';
import { MOEDAS } from '@/lib/util';
import { idsDosAtivos } from '@/lib/historico-carteira';
import { useSeriesPrecos } from '@/components/carteira/use-historico';
import { useToast } from '@/components/ui/toast';

// Dados compartilhados por Início e Carteira: busca, cache em memória,
// realtime, recarga por foco e cálculo das posições.
export function useDadosCarteira() {
  const { mostrar } = useToast();
  const [lancs, setLancs] = useState<Lancamento[]>(() => lerCache()?.lancs ?? []);
  const [cots, setCots] = useState<Cotacao[]>(() => lerCache()?.cots ?? []);
  const [carregando, setCarregando] = useState(() => !lerCache());
  const [erroCarga, setErroCarga] = useState(false);
  const [atualizadoEm, setAtualizadoEm] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);

  // Tópico único por instância: o canal antigo ainda está saindo quando a
  // outra tela monta, e reaproveitar o nome entrega um canal morrendo.
  const idCanal = useId().replace(/[^a-zA-Z0-9]/g, '');
  const requisicaoRef = useRef(0);

  const carregar = useCallback(async (comSkeleton = false) => {
    const id = ++requisicaoRef.current;
    if (comSkeleton) setCarregando(true);
    setErroCarga(false);
    try {
      const [l, c, ultima] = await Promise.all([
        buscarLancamentos(),
        buscarCotacoes(),
        supabase
          .from('precos_mercado')
          .select('atualizado_em')
          .order('atualizado_em', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (id !== requisicaoRef.current) return;
      if (ultima.data?.atualizado_em) setAtualizadoEm(String(ultima.data.atualizado_em));
      setLancs(l);
      setCots(c);
      setVersao((n) => n + 1);
      guardarCache(l, c);
    } catch (e) {
      if (id !== requisicaoRef.current) return;
      setErroCarga(true);
      mostrar('Erro ao carregar: ' + (e as Error).message, 'erro');
    } finally {
      if (id === requisicaoRef.current) setCarregando(false);
    }
  }, [mostrar]);

  // Resposta atrasada não pode tocar em estado nem em toast depois da saída.
  useEffect(() => () => { requisicaoRef.current += 1; }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  useEffect(() => registrarAtualizacao(() => carregar()), [carregar]);

  useEffect(() => {
    const atualizar = () => { void carregar(); };
    window.addEventListener('mywallet:atualizar-dados', atualizar);
    return () => window.removeEventListener('mywallet:atualizar-dados', atualizar);
  }, [carregar]);

  // Tempo real: lançamentos do usuário e preços globais.
  useEffect(() => {
    let cancelado = false;
    let debounce: number | undefined;

    const agendar = () => {
      if (cancelado) return;
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => {
        if (cancelado) return;
        void carregar();
      }, 700);
    };

    const canal = supabase.channel(`mywallet-tempo-real-${idCanal}`);

    supabase.auth.getSession().then(({ data }) => {
      if (cancelado) return;
      const uid = data.session?.user.id;
      const filtro = uid ? { filter: `user_id=eq.${uid}` } : {};
      canal
        .on('postgres_changes', { event: '*', schema: 'public', table: 'lancamentos', ...filtro }, agendar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'precos_mercado' }, agendar)
        .subscribe();
    });

    return () => {
      cancelado = true;
      window.clearTimeout(debounce);
      void supabase.removeChannel(canal);
    };
  }, [carregar, idCanal]);

  // Fallback quando o Realtime não estiver disponível.
  useEffect(() => {
    const atualizar = () => {
      if (document.visibilityState !== 'visible') return;
      void carregar();
    };
    const timer = window.setInterval(atualizar, 60_000);
    document.addEventListener('visibilitychange', atualizar);
    window.addEventListener('focus', atualizar);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', atualizar);
      window.removeEventListener('focus', atualizar);
    };
  }, [carregar]);

  const { posicoes, resultado } = useMemo(() => calcularCarteira(lancs, cots), [lancs, cots]);
  const idsAtivos = useMemo(
    () => idsDosAtivos(posicoes, lancs, cots, MOEDAS),
    [posicoes, lancs, cots],
  );
  const { series: series7d } = useSeriesPrecos(idsAtivos, 7);

  return {
    lancs,
    cots,
    posicoes,
    resultado,
    atualizadoEm,
    idsAtivos,
    series7d,
    carregando,
    erroCarga,
    versao,
    carregar,
  };
}
