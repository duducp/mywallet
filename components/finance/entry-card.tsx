'use client';

import { categoryLabel, type FinancialEntry } from '@/lib/finance';
import { accountText, entryAmount } from '@/lib/money-entry';
import { Money } from '@/components/ui/money';
import { EntryIcon } from '@/components/finance/icons';

/**
 * Movimentação na lista do mobile. A data fica no título do dia; número, tipo
 * e demais campos ficam no detalhe, a um toque.
 */
export function EntryCard({ entry }: { entry: FinancialEntry }) {
  const hasAccount = Boolean(entry.account || entry.account_to);
  return (
    <article className='flex items-center gap-3 px-3 py-2.5'>
      <EntryIcon entry={entry} />
      <div className='min-w-0 flex-1'>
        <p className='truncate text-body-2-medium text-text-primary'>{entry.description}</p>
        <p className='truncate text-caption-1-regular text-text-tertiary'>
          {categoryLabel(entry.type, entry.category)}{hasAccount ? ` · ${accountText(entry)}` : ''}
        </p>
      </div>
      <Money {...entryAmount(entry)} className='shrink-0 text-body-2-semibold tabular-nums' />
    </article>
  );
}
