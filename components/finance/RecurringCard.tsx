'use client';

import { useState } from 'react';
import { RestartLinear } from 'solar-icon-set';
import { deleteRecurringEntry, updateRecurringAmount } from '@/lib/planning-data';
import type { RecurringEntry } from '@/lib/planning';
import { accountText, entryAmount } from '@/lib/money-entry';
import { AmountDialog } from '@/components/finance/AmountDialog';
import { EntryIcon } from '@/components/finance/icons';
import { CardHeader } from '@/components/ui/card-header';
import { Money } from '@/components/ui/money';
import { Surface } from '@/components/ui/surface';
import { useToast } from '@/components/ui/toast';

/** Movimentações que se repetem todo mês; tocar muda o valor ou encerra. */
export function RecurringCard({ items, onChanged }: { items: RecurringEntry[]; onChanged: () => void }) {
  const { show } = useToast();
  const [open, setOpen] = useState<RecurringEntry | null>(null);
  if (!items.length) return null;

  const finish = (message: string) => {
    setOpen(null);
    show(message, 'sucesso');
    onChanged();
  };

  return (
    <Surface className='mb-4 p-4 max-md:p-5'>
      <CardHeader icon={RestartLinear} title='Todo mês' subtitle='Lançadas sozinhas na data' />
      <ul className='-mx-2 mt-2 divide-y divide-separator-border'>
        {items.map((item) => (
          <li key={item.id}>
            <button
              type='button'
              onClick={() => setOpen(item)}
              aria-label={`Alterar repetição de ${item.description}`}
              className='flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-start outline-none transition-colors hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring'
            >
              <EntryIcon entry={item} />
              <span className='min-w-0 flex-1'>
                <span className='block truncate text-body-2-medium text-text-primary'>{item.description}</span>
                <span className='block truncate text-caption-1-regular text-text-tertiary'>
                  Todo dia {item.day}{item.account ? ` · ${accountText(item)}` : ''}
                </span>
              </span>
              <Money {...entryAmount(item)} className='shrink-0 text-body-2-semibold tabular-nums' />
            </button>
          </li>
        ))}
      </ul>

      <AmountDialog
        isOpen={!!open}
        title={open?.description ?? 'Repetição'}
        description='Vale para os próximos meses. O que já foi lançado não muda.'
        label='Valor mensal (R$)'
        initial={open?.amount ?? null}
        removeLabel='Parar de repetir'
        onSave={async (amount) => {
          if (!open) return;
          await updateRecurringAmount(open.id, amount);
          finish('Valor mensal atualizado.');
        }}
        onRemove={async () => {
          if (!open) return;
          await deleteRecurringEntry(open.id);
          finish('Repetição encerrada.');
        }}
        onClose={() => setOpen(null)}
      />
    </Surface>
  );
}
