'use client';

import { useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Cotacao, Lancamento } from '@/lib/carteira';
import { buscarCotacoes, buscarLancamentos } from '@/lib/lancamentos-data';
import { calcularCarteira } from '@/lib/carteira';
import { guardarCache, lerCache } from '@/lib/cache';
import { useCargaRemota } from '@/lib/use-carga-remota';
import { MOEDAS } from '@/lib/util';
import { idsDosAtivos } from '@/lib/historico-carteira';
import { useSeriesPrecos } from '@/lib/use-series-precos';

const TABELAS_CARTEIRA = [{ table: 'lancamentos', onlyUser: true }, { table: 'precos_mercado' }];

async function buscarDadosCarteira() {
  const [lancs, cots, ultima] = await Promise.all([
    buscarLancamentos(),
    buscarCotacoes(),
    supabase
      .from('precos_mercado')
      .select('atualizado_em')
      .order('atualizado_em', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  return { lancs, cots, atualizadoEm: ultima.data?.atualizado_em ? String(ultima.data.atualizado_em) : null };
}

// Dados compartilhados por Início e Carteira: busca, cache em memória,
// realtime, recarga por foco e cálculo das posições.
export function useDadosCarteira() {
  const [lancs, setLancs] = useState<Lancamento[]>(() => lerCache()?.lancs ?? []);
  const [cots, setCots] = useState<Cotacao[]>(() => lerCache()?.cots ?? []);
  const [atualizadoEm, setAtualizadoEm] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);

  const { carregando, erroCarga, carregar } = useCargaRemota({
    buscar: buscarDadosCarteira,
    aplicar: (dados) => {
      if (dados.atualizadoEm) setAtualizadoEm(dados.atualizadoEm);
      setLancs(dados.lancs);
      setCots(dados.cots);
      setVersao((n) => n + 1);
      guardarCache(dados.lancs, dados.cots);
    },
    tabelas: TABELAS_CARTEIRA,
    carregadoDoCache: !!lerCache(),
    mensagemErro: 'Erro ao carregar',
  });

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
