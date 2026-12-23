'use client';

import { useMemo } from 'react';
import type { Cotacao, Lancamento } from '@/lib/carteira';
import { janelaDoPeriodo, montarSeriePatrimonio, variacaoDaSerie, type Periodo } from '@/lib/historico-carteira';
import { coberturaTotal, montarSerieTotal, type PatrimonioComponentes } from '@/lib/patrimonio';
import { caixinhaBalance, type FinancialEntry } from '@/lib/finance';
import { useSeriesPrecos } from '@/lib/use-series-precos';

/**
 * Série do card de patrimônio: histórico de preços × quantidade em posse,
 * mais o caixa por dia, só com as partes escolhidas (cripto, dinheiro,
 * caixinha). Sem cobertura completa, o card mostra o estado vazio.
 */
export function useSeriePatrimonio({ lancs, cots, ids, entries, periodo, opcoes, atual, dinheiro }: {
  lancs: Lancamento[];
  cots: Cotacao[];
  ids: Map<string, string>;
  entries: FinancialEntry[];
  periodo: Periodo;
  opcoes: PatrimonioComponentes;
  atual: number;
  dinheiro: number;
}) {
  const precosAtuais = useMemo(
    () => new Map(cots.map((c) => [c.simbolo.toUpperCase(), c.cotacao])),
    [cots],
  );

  const janela = useMemo(() => janelaDoPeriodo(periodo, lancs), [periodo, lancs]);
  const { series, carregando: historicoCarregando, falhou, recarregar } = useSeriesPrecos(ids, janela.dias);

  const { pontos, cobertura } = useMemo(
    () => montarSeriePatrimonio({
      lancs,
      series,
      precosAtuais,
      inicio: janela.inicio,
    }),
    [lancs, series, precosAtuais, janela.inicio],
  );

  const caixinha = useMemo(() => caixinhaBalance(entries), [entries]);

  const pontosTotal = useMemo(
    () => montarSerieTotal({
      pontos,
      entries,
      inicio: janela.inicio,
      componentes: opcoes,
    }),
    [pontos, entries, janela.inicio, opcoes],
  );
  const total =
    (opcoes.cripto ? atual : 0) +
    (opcoes.dinheiro ? dinheiro : 0) +
    (opcoes.caixinha ? caixinha : 0);
  const coberturaConsolidada = coberturaTotal({
    coberturaCripto: opcoes.cripto && pontos.length ? cobertura : 0,
    crypto: atual,
    cash: dinheiro,
    caixinha,
    componentes: opcoes,
  });

  const variacao = useMemo(() => variacaoDaSerie(pontosTotal), [pontosTotal]);
  const semSerie = falhou && opcoes.cripto;
  const temPeriodo = !historicoCarregando && pontosTotal.length >= 2 && coberturaConsolidada >= 0.999 && !semSerie;

  return { janela, caixinha, total, pontosTotal, coberturaConsolidada, variacao, semSerie, temPeriodo, historicoCarregando, falhou, recarregar };
}
