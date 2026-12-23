'use client';

import { useMemo } from 'react';
import { ArrowRightDownLinear, ArrowRightUpLinear, WadOfMoneyLinear } from 'solar-icon-set';
import { currentMonth, monthLabel, summaryOf, type FinancialEntry } from '@/lib/finance';
import { Money } from '@/components/ui/money';
import { Skeleton } from '@/components/ui/skeleton';
import { CartaoResumoHome, MetricasResumoHome, VazioResumoHome } from '@/components/inicio/cartao-resumo-home';

// Resumo do mês em cartão: cabeçalho com badge (como os demais cards da Home),
// CTA em pill, métricas com divisória e o estado vazio no mesmo formato.
export function FinanceOverview({ entries, loading }: { entries: FinancialEntry[]; loading: boolean }) {
  const mes = currentMonth();
  const resumo = useMemo(() => summaryOf(entries, mes), [entries, mes]);
  const temMovimentacoes = entries.some((e) => e.occurred_on.startsWith(mes));

  return (
    <CartaoResumoHome
      icone={WadOfMoneyLinear}
      titulo='Dinheiro'
      subtitulo={monthLabel(mes)}
      subtituloCapitalizado
      destino='/carteira?aba=dinheiro'
    >
      {loading && !entries.length ? (
        <Skeleton className='mt-4 h-12 w-40' />
      ) : temMovimentacoes ? (
        <MetricasResumoHome
          rotulo='Saldo do mês'
          principal={<Money valor={resumo.balance} />}
          metricas={[
            {
              rotulo: <><ArrowRightUpLinear size={12} className='shrink-0 text-state-success-text' aria-hidden />Entradas</>,
              valor: <Money valor={resumo.income} tom='sucesso' className='text-body-2-medium' />,
            },
            {
              rotulo: <><ArrowRightDownLinear size={12} className='shrink-0 text-text-error-primary' aria-hidden />Saídas</>,
              valor: <Money valor={-resumo.expense} tom='erro' className='text-body-2-medium' />,
            },
          ]}
        />
      ) : (
        <VazioResumoHome texto='Sem movimentações neste mês.' rotulo='Nova movimentação' novo='/nova?aba=dinheiro' />
      )}
    </CartaoResumoHome>
  );
}
