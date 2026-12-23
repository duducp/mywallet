'use client';

import { categoryLabel, type FinancialEntry } from '@/lib/finance';
import { entryBadge, accountText, entryLabel, entryAmount } from '@/lib/money-entry';
import { fmtDate } from '@/lib/format';
import type { Column } from '@/components/ui/data-view';
import { Money } from '@/components/ui/money';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import { Badge } from '@/components/ui/badge';

/** Colunas da visão desktop da lista de movimentações, no padrão do cripto. */
export function useEntryColumns(entryNumbers: Map<string, number>): Column<FinancialEntry>[] {
  return [
    {
      itemKey: 'numero',
      title: '#',
      render: (e) => <span className='text-text-tertiary'>{entryNumbers.get(e.id) ?? '-'}</span>,
    },
    { itemKey: 'data', title: 'Data', render: (e) => fmtDate(e.occurred_on) },
    {
      itemKey: 'descricao',
      title: 'Descrição',
      main: true,
      render: (e) => (
        <div className='min-w-0'>
          <p className='flex min-w-0 items-center gap-1.5'>
            <span className='truncate text-body-medium text-text-primary'>{e.description}</span>
            {e.account ? (
              <span className='shrink-0' title={e.account}>
                <BrandAvatar name={e.account} size={14} />
              </span>
            ) : null}
            {e.type === 'transfer' && e.account_to ? (
              <span className='shrink-0' title={e.account_to}>
                <BrandAvatar name={e.account_to} size={14} />
              </span>
            ) : null}
          </p>
          <p className='truncate text-caption-1-regular text-text-tertiary'>
            #{entryNumbers.get(e.id) ?? '-'} · {categoryLabel(e.type, e.category)} · {accountText(e)}
          </p>
        </div>
      ),
    },
    {
      itemKey: 'tipo',
      title: 'Tipo',
      render: (e) => <Badge className={entryBadge(e)}>{entryLabel(e)}</Badge>,
    },
    { itemKey: 'categoria', title: 'Categoria', render: (e) => categoryLabel(e.type, e.category) },
    {
      itemKey: 'valor',
      title: 'Valor',
      alignment: 'direita',
      render: (e) => <Money {...entryAmount(e)} className='tabular-nums' />,
    },
  ];
}
