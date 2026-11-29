'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  AddCircleLinear,
  ArrowRightDownLinear,
  ArrowRightLinear,
  ArrowRightUpLinear,
  WadOfMoneyLinear,
} from 'solar-icon-set';
import { currentMonth, monthLabel, summaryOf, type FinancialEntry } from '@/lib/finance';
import { comRetorno } from '@/lib/retorno';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { Money } from '@/components/ui/money';
import { Skeleton } from '@/components/ui/skeleton';

// Resumo do mês em cartão: cabeçalho com badge (como os demais cards da Home),
// CTA em pill, métricas com divisória e o estado vazio no mesmo formato.
export function FinanceOverview({ entries, loading }: { entries: FinancialEntry[]; loading: boolean }) {
  const router = useRouter();
  const mes = currentMonth();
  const resumo = useMemo(() => summaryOf(entries, mes), [entries, mes]);
  const temMovimentacoes = entries.some((e) => e.occurred_on.startsWith(mes));

  return (
    <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5 lg:p-5'>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span
            className='grid size-8 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
            aria-hidden
          >
            <WadOfMoneyLinear size={16} />
          </span>
          <div className='min-w-0'>
            <p className='truncate text-caption-1-medium uppercase tracking-[0.08em] text-text-tertiary'>Dinheiro</p>
            <p className='truncate text-caption-1-regular capitalize text-text-tertiary'>{monthLabel(mes)}</p>
          </div>
        </div>
        <Button
          variant='primary'
          size='small'
          trailingIcon={ArrowRightLinear}
          onClick={() => router.push('/carteira?aba=dinheiro')}
          className='shrink-0 rounded-full'
        >
          Ver carteira
        </Button>
      </div>

      {loading && !entries.length ? (
        <Skeleton className='mt-4 h-12 w-40' />
      ) : temMovimentacoes ? (
        <div className='mt-4 border-t border-separator-border pt-4'>
          <p className='text-caption-1-regular text-text-tertiary'>Saldo do mês</p>
          <p className='mt-1 text-title-2-semibold'>
            <Money valor={resumo.balance} />
          </p>
          <div className='mt-3 grid grid-cols-2 gap-4'>
            <div>
              <p className='flex items-center gap-1 text-caption-1-regular text-text-tertiary'>
                <ArrowRightUpLinear size={12} className='shrink-0 text-state-success-text' aria-hidden />
                Entradas
              </p>
              <p className='mt-1'>
                <Money valor={resumo.income} tom='sucesso' className='text-body-2-medium' />
              </p>
            </div>
            <div>
              <p className='flex items-center gap-1 text-caption-1-regular text-text-tertiary'>
                <ArrowRightDownLinear size={12} className='shrink-0 text-text-error-primary' aria-hidden />
                Saídas
              </p>
              <p className='mt-1'>
                <Money valor={-resumo.expense} tom='erro' className='text-body-2-medium' />
              </p>
            </div>
          </div>
        </div>
      ) : (
        <>
          <p className='mt-4 text-body-2-regular text-text-secondary'>Sem movimentações neste mês.</p>
          <Button
            variant='secondary'
            size='small'
            leadingIcon={AddCircleLinear}
            onClick={() => router.push(comRetorno('/nova?aba=dinheiro', '/'))}
            className='mt-3'
          >
            Nova movimentação
          </Button>
        </>
      )}
    </Surface>
  );
}
