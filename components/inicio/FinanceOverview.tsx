'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { AddCircleLinear, AltArrowRightLinear, BillListLinear } from 'solar-icon-set';
import { currentMonth, monthLabel, summaryOf, type FinancialEntry } from '@/lib/finance';
import { comRetorno } from '@/lib/retorno';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { Money } from '@/components/ui/money';
import { Skeleton } from '@/components/ui/skeleton';

export function FinanceOverview({ entries, loading }: { entries: FinancialEntry[]; loading: boolean }) {
  const router = useRouter();
  const mes = currentMonth();
  const resumo = useMemo(() => summaryOf(entries, mes), [entries, mes]);
  const temMovimentacoes = entries.some((e) => e.occurred_on.startsWith(mes));

  return (
    <Surface className='mb-4 p-4'>
      <div className='flex items-start justify-between gap-2'>
        <div>
          <p className='flex items-center gap-1.5 text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>
            <BillListLinear size={14} aria-hidden /> Dinheiro
          </p>
          <p className='mt-1 text-caption-1-regular capitalize text-text-tertiary'>{monthLabel(mes)}</p>
        </div>
        <button
          type='button'
          onClick={() => router.push('/carteira?aba=dinheiro')}
          className='flex items-center gap-1 text-caption-1-medium text-accent-600 hover:underline dark:text-accent-400'
        >
          Ver dinheiro <AltArrowRightLinear size={14} aria-hidden />
        </button>
      </div>

      {loading && !entries.length ? (
        <Skeleton className='mt-3 h-12 w-40' />
      ) : temMovimentacoes ? (
        <div className='mt-3 flex flex-wrap items-end gap-x-6 gap-y-2'>
          <div>
            <p className='text-caption-1-regular text-text-tertiary'>Saldo do mês</p>
            <Money valor={resumo.balance} className='text-title-2-semibold' />
          </div>
          <div className='flex gap-4'>
            <div>
              <p className='text-caption-1-regular text-text-tertiary'>Entradas</p>
              <Money valor={resumo.income} tom='sucesso' className='text-body-2-medium' />
            </div>
            <div>
              <p className='text-caption-1-regular text-text-tertiary'>Saídas</p>
              <Money valor={-resumo.expense} tom='erro' className='text-body-2-medium' />
            </div>
          </div>
        </div>
      ) : (
        <div className='mt-3 flex flex-col items-start gap-2'>
          <p className='text-body-2-regular text-text-secondary'>Sem movimentações neste mês.</p>
          <Button variant='secondary' size='small' leadingIcon={AddCircleLinear} onClick={() => router.push(comRetorno('/nova?aba=dinheiro', '/'))}>
            Nova movimentação
          </Button>
        </div>
      )}
    </Surface>
  );
}
