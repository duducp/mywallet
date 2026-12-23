'use client';

import { useMemo, useState } from 'react';
import { cx } from '@/utils/cx';
import { Money } from '@/components/ui/money';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import { CompositionDonut } from '@/components/ui/composition-donut';
import { surfaceClass } from '@/components/ui/surface';

export type AccountBalanceRow = { account: string; balance: number };

const LIMIT = 5;

/**
 * Saldo por conta derivado do histórico, na mesma estrutura de “Seus ativos”:
 * título de seção com contagem, card-lista e rodapé com o total.
 */
export function AccountsCard({ balances, active, onOpen }: {
  balances: AccountBalanceRow[];
  active: string;
  onOpen: (account: string) => void;
}) {
  const [expanded, setExpandido] = useState(false);
  const total = useMemo(() => balances.reduce((soma, account) => soma + account.balance, 0), [balances]);
  const composition = useMemo(
    () => balances
      .filter((account) => account.balance > 0)
      .map((account) => ({ label: account.account, value: account.balance })),
    [balances],
  );
  const visibleItems = expanded ? balances : balances.slice(0, LIMIT);

  return (
    <section aria-label='Saldo por conta' className='mb-4'>
      <div className='mb-3 flex items-center justify-between gap-3'>
        <div className='min-w-0'>
          <h2 className='text-title-3-semibold text-text-primary'>Saldo por conta</h2>
          <p className='text-caption-1-regular text-text-tertiary'>
            {balances.length} {balances.length === 1 ? 'conta' : 'contas'}
          </p>
        </div>
      </div>

      {composition.length >= 2 ? (
        <CompositionDonut
          items={composition}
          label='Distribuição do dinheiro por conta'
          className={cx(surfaceClass, 'mb-3 max-w-3xl p-4')}
        />
      ) : null}

      <ul className={cx(surfaceClass, 'divide-y divide-separator-border p-1.5')}>
        {visibleItems.map(({ account, balance }) => {
          const selectedItem = active === account;
          return (
            <li key={account}>
              <button
                type='button'
                onClick={() => onOpen(account)}
                aria-label={`Ver detalhes da conta ${account}`}
                className={cx(
                  'flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                  selectedItem ? 'bg-accent-50 dark:bg-accent-900/40' : 'hover:bg-background-secondary-hover',
                )}
              >
                <BrandAvatar
                  name={account}
                  size={36}
                  className={selectedItem ? 'ring-2 ring-accent-500' : undefined}
                />
                <span className='min-w-0 flex-1'>
                  <span className={cx(
                    'block truncate text-body-2-medium',
                    selectedItem ? 'text-accent-700 dark:text-accent-300' : 'text-text-primary',
                  )}>
                    {account}
                  </span>
                  {selectedItem ? (
                    <span className='block text-caption-1-regular text-text-tertiary'>Filtrando as movimentações</span>
                  ) : null}
                </span>
                <Money
                  value={balance}
                  tone={balance < 0 ? 'erro' : 'neutro'}
                  className='shrink-0 text-body-2-medium tabular-nums'
                />
              </button>
            </li>
          );
        })}

        <li className='flex items-center justify-between gap-3 px-3 py-3'>
          <span className='text-body-2-medium text-text-secondary'>Total nas contas</span>
          <Money value={total} tone={total < 0 ? 'erro' : 'neutro'} className='text-body-2-semibold tabular-nums' />
        </li>
      </ul>

      {balances.length > LIMIT ? (
        <button
          type='button'
          onClick={() => setExpandido((v) => !v)}
          className='mt-2 px-1 text-caption-1-medium text-text-tertiary underline-offset-2 hover:underline'
        >
          {expanded ? 'Mostrar menos' : `Ver todas (${balances.length})`}
        </button>
      ) : null}

      <p className='mt-2 px-1 text-caption-1-regular text-text-tertiary'>
        Lançamentos sem conta ficam de fora.
      </p>
    </section>
  );
}
