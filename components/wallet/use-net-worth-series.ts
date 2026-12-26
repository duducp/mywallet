'use client';

import { useMemo } from 'react';
import type { Quote, Transaction } from '@/lib/wallet';
import { periodWindow, buildNetWorthSeries, marketChange, seriesVariation, type Range } from '@/lib/wallet-history';
import { consolidatedCoverage, buildTotalSeries, type NetWorthParts } from '@/lib/net-worth';
import { piggyBankBalance, type FinancialEntry } from '@/lib/finance';
import { usePriceSeries } from '@/lib/use-price-series';

/**
 * Série do card de patrimônio: histórico de preços × quantidade em posse,
 * mais o caixa por dia, só com as partes escolhidas (cripto, dinheiro,
 * caixinha). Sem cobertura completa, o card mostra o estado vazio.
 */
export function useNetWorthSeries({ transactions, quotes, ids, entries, range, options, current, money }: {
  transactions: Transaction[];
  quotes: Quote[];
  ids: Map<string, string>;
  entries: FinancialEntry[];
  range: Range;
  options: NetWorthParts;
  current: number;
  money: number;
}) {
  const currentPrices = useMemo(
    () => new Map(quotes.map((c) => [c.simbolo.toUpperCase(), c.cotacao])),
    [quotes],
  );

  const period = useMemo(() => periodWindow(range, transactions), [range, transactions]);
  const { series, loading: historyLoading, failed, reload } = usePriceSeries(ids, period.days);

  const { points, coverage } = useMemo(
    () => buildNetWorthSeries({
      transactions,
      series,
      currentPrices,
      startsAt: period.startsAt,
    }),
    [transactions, series, currentPrices, period.startsAt],
  );

  const piggyBank = useMemo(() => piggyBankBalance(entries), [entries]);

  const totalPoints = useMemo(
    () => buildTotalSeries({
      points,
      entries,
      startsAt: period.startsAt,
      parts: options,
    }),
    [points, entries, period.startsAt, options],
  );
  const total =
    (options.cripto ? current : 0) +
    (options.dinheiro ? money : 0) +
    (options.caixinha ? piggyBank : 0);
  const totalCoverage = consolidatedCoverage({
    cryptoCoverage: options.cripto && points.length ? coverage : 0,
    crypto: current,
    cash: money,
    piggyBank,
    parts: options,
  });

  const variation = useMemo(() => seriesVariation(totalPoints), [totalPoints]);
  // O resto da variação é dinheiro que entrou ou saiu (salário, gastos, aportes).
  const market = useMemo(
    () => (options.cripto ? marketChange(points, transactions) : 0),
    [options.cripto, points, transactions],
  );
  const noSeries = failed && options.cripto;
  const hasRange = !historyLoading && totalPoints.length >= 2 && totalCoverage >= 0.999 && !noSeries;

  return { janela: period, caixinha: piggyBank, total, totalPoints, totalCoverage, variacao: variation, market, noSeries, hasRange, historyLoading, failed, reload };
}
