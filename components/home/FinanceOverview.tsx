'use client';

import { useMemo } from 'react';
import { ArrowRightDownLinear, ArrowRightUpLinear, WadOfMoneyLinear } from 'solar-icon-set';
import { currentMonth, monthLabel, summaryOf, type FinancialEntry } from '@/lib/finance';
import { Money } from '@/components/ui/money';
import { Skeleton } from '@/components/ui/skeleton';
import { HomeSummaryCard, HomeSummaryMetrics, HomeSummaryEmpty } from '@/components/home/home-summary-card';

// Resumo do mês em cartão: cabeçalho com badge (como os demais cards da Home),
// CTA em pill, métricas com divisória e o estado vazio no mesmo formato.
export function FinanceOverview({ entries, loading }: { entries: FinancialEntry[]; loading: boolean }) {
  const month = currentMonth();
  const summary = useMemo(() => summaryOf(entries, month), [entries, month]);
  const hasEntries = entries.some((e) => e.occurred_on.startsWith(month));

  return (
    <HomeSummaryCard
      icon={WadOfMoneyLinear}
      title='Seu mês'
      subtitle={monthLabel(month)}
      capitalizedSubtitle
      destination='/wallet?tab=money'
      actionLabel='Ver dinheiro'
    >
      {loading && !entries.length ? (
        <Skeleton className='mt-4 h-12 w-40' />
      ) : hasEntries ? (
        <HomeSummaryMetrics
          label='Saldo do mês'
          main={<Money value={summary.balance} />}
          metrics={[
            {
              label: <><ArrowRightUpLinear size={12} className='shrink-0 text-state-success-text' aria-hidden />Entradas</>,
              value: <Money value={summary.income} tone='sucesso' className='text-body-2-medium' />,
            },
            {
              label: <><ArrowRightDownLinear size={12} className='shrink-0 text-text-error-primary' aria-hidden />Saídas</>,
              value: <Money value={-summary.expense} tone='erro' className='text-body-2-medium' />,
            },
          ]}
        />
      ) : (
        <HomeSummaryEmpty text='Sem movimentações neste mês.' label='Nova movimentação' next='/new?tab=money' />
      )}
    </HomeSummaryCard>
  );
}
