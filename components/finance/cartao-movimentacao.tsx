'use client';

import { AltArrowRightLinear, ArrowRightDownLinear, ArrowRightUpLinear, Safe2Linear, TransferHorizontalLinear } from 'solar-icon-set';
import { categoryLabel, isCaixinha, type FinancialEntry } from '@/lib/finance';
import { fmtData } from '@/lib/util';
import { cx } from '@/utils/cx';
import { CampoDado } from '@/components/ui/campo-dado';
import { Money } from '@/components/ui/money';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import { contaTexto, rotuloMovimentacao } from '@/components/finance/colunas-movimentacoes';

/** Card de uma movimentação na lista do mobile, espelhando o lançamento do cripto. */
export function CartaoMovimentacao({ entry, numero }: { entry: FinancialEntry; numero?: number }) {
  const entrada = entry.type === 'income';
  const transferencia = entry.type === 'transfer';
  const caixinha = isCaixinha(entry);
  const Icone = caixinha
    ? Safe2Linear
    : transferencia
      ? TransferHorizontalLinear
      : entrada
        ? ArrowRightUpLinear
        : ArrowRightDownLinear;

  return (
    <article className='rounded-3xl border border-border-button-default bg-background-secondary-default p-4 shadow-card'>
      <div className='flex items-center justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span
            className={cx(
              'grid size-9 shrink-0 place-items-center rounded-full bg-background-tertiary-default',
              transferencia || caixinha ? 'text-text-secondary' : entrada ? 'text-state-success-text' : 'text-text-error-primary',
            )}
            aria-hidden
          >
            <Icone size={18} />
          </span>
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
          <span
            className={cx(
              'inline-flex rounded-full px-2.5 py-0.5 text-caption-1-semibold',
              transferencia || caixinha
                ? 'bg-background-tertiary-default text-text-secondary'
                : entrada
                  ? 'bg-state-success-base text-state-success-text'
                  : 'bg-background-tertiary-error text-text-error-primary',
            )}
          >
            {rotuloMovimentacao(entry.type, entry.category)}
          </span>
          <AltArrowRightLinear size={16} className='text-text-tertiary' aria-hidden />
        </span>
      </div>

      <div className='mt-4 flex items-end justify-between gap-3'>
        <div className='min-w-0'>
          <p className='text-caption-1-medium text-text-tertiary'>Valor</p>
          <p className='text-title-2-semibold tabular-nums text-text-primary'>
            <Money
              valor={entry.type === 'expense' && !caixinha ? -entry.amount : entry.amount}
              tom={transferencia || caixinha ? 'neutro' : 'auto'}
            />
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
