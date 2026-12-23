'use client';

import { cx } from '@/utils/cx';
import { AltArrowRightLinear } from 'solar-icon-set';
import { categoryLabel, type FinancialEntry } from '@/lib/finance';
import { badgeMovimentacao, contaTexto, rotuloMovimentacao, valorMovimentacao } from '@/lib/movimentacao';
import { fmtData } from '@/lib/formato';
import { CampoDado } from '@/components/ui/campo-dado';
import { Money } from '@/components/ui/money';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import { Badge } from '@/components/ui/badge';
import { IconeMovimentacao } from '@/components/finance/icons';
import { classeSurface } from '@/components/ui/surface';

/** Card de uma movimentação na lista do mobile, espelhando o lançamento do cripto. */
export function CartaoMovimentacao({ entry, numero }: { entry: FinancialEntry; numero?: number }) {
  const transferencia = entry.type === 'transfer';

  return (
    <article className={cx(classeSurface, 'p-4')}>
      <div className='flex items-center justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <IconeMovimentacao entry={entry} />
          <div className='min-w-0'>
            <p className='truncate text-body-medium text-text-primary'>{entry.description}</p>
            <p className='flex min-w-0 items-center gap-1 truncate text-caption-1-regular text-text-tertiary'>
              <span>#{numero ?? '-'}</span>
              {entry.account ? (
                <>
                  <span aria-hidden>·</span>
                  <BrandAvatar name={entry.account} size={14} />
                  <span className='truncate'>{entry.account}</span>
                </>
              ) : null}
              {transferencia && entry.account_to ? (
                <>
                  <span aria-hidden>→</span>
                  <BrandAvatar name={entry.account_to} size={14} />
                  <span className='truncate'>{entry.account_to}</span>
                </>
              ) : null}
            </p>
          </div>
        </div>
        <span className='flex shrink-0 items-center gap-2'>
          <Badge className={badgeMovimentacao(entry)}>{rotuloMovimentacao(entry)}</Badge>
          <AltArrowRightLinear size={16} className='text-text-tertiary' aria-hidden />
        </span>
      </div>

      <div className='mt-4 flex items-end justify-between gap-3'>
        <div className='min-w-0'>
          <p className='text-caption-1-medium text-text-tertiary'>Valor</p>
          <p className='text-title-2-semibold tabular-nums text-text-primary'>
            <Money {...valorMovimentacao(entry)} />
          </p>
        </div>
      </div>

      <dl className='mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-separator-border pt-3'>
        <CampoDado rotulo='Data'>{fmtData(entry.occurred_on)}</CampoDado>
        <CampoDado rotulo='Categoria'>{categoryLabel(entry.type, entry.category)}</CampoDado>
        <CampoDado rotulo='Conta'>{contaTexto(entry)}</CampoDado>
      </dl>
    </article>
  );
}
