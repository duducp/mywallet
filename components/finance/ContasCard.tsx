'use client';

import { useMemo, useState } from 'react';
import { cx } from '@/utils/cx';
import { Money } from '@/components/ui/money';

export type SaldoConta = { account: string; balance: number };

const LIMITE = 5;

/**
 * Saldo por conta derivado do histórico, na mesma estrutura de “Seus ativos”:
 * título de seção com contagem, card-lista e rodapé com o total.
 */
export function ContasCard({ saldos, ativa, onSelecionar }: {
  saldos: SaldoConta[];
  ativa: string;
  onSelecionar: (conta: string) => void;
}) {
  const [expandido, setExpandido] = useState(false);
  const total = useMemo(() => saldos.reduce((soma, conta) => soma + conta.balance, 0), [saldos]);
  const visiveis = expandido ? saldos : saldos.slice(0, LIMITE);

  return (
    <section aria-label='Saldo por conta' className='mb-4'>
      <div className='mb-3 flex items-center justify-between gap-3'>
        <div className='min-w-0'>
          <h2 className='text-title-3-semibold text-text-primary'>Saldo por conta</h2>
          <p className='text-caption-1-regular text-text-tertiary'>
            {saldos.length} {saldos.length === 1 ? 'conta' : 'contas'}
          </p>
        </div>
      </div>

      <ul className='divide-y divide-separator-border rounded-3xl border border-border-button-default bg-background-secondary-default p-1.5 shadow-card'>
        {visiveis.map(({ account, balance }) => {
          const selecionada = ativa === account;
          return (
            <li key={account}>
              <button
                type='button'
                aria-pressed={selecionada}
                onClick={() => onSelecionar(selecionada ? '' : account)}
                className={cx(
                  'flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                  selecionada ? 'bg-accent-50 dark:bg-accent-900/40' : 'hover:bg-background-secondary-hover',
                )}
              >
                <span
                  className={cx(
                    'grid size-9 shrink-0 place-items-center rounded-full text-caption-1-semibold',
                    selecionada
                      ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
                      : 'bg-background-tertiary-default text-text-secondary',
                  )}
                  aria-hidden
                >
                  {(account[0] ?? '?').toUpperCase()}
                </span>
                <span className='min-w-0 flex-1'>
                  <span className={cx(
                    'block truncate text-body-2-medium',
                    selecionada ? 'text-accent-700 dark:text-accent-300' : 'text-text-primary',
                  )}>
                    {account}
                  </span>
                  {selecionada ? (
                    <span className='block text-caption-1-regular text-text-tertiary'>Filtrando as movimentações</span>
                  ) : null}
                </span>
                <Money
                  valor={balance}
                  tom={balance < 0 ? 'erro' : 'neutro'}
                  className='shrink-0 text-body-2-medium tabular-nums'
                />
              </button>
            </li>
          );
        })}

        <li className='flex items-center justify-between gap-3 px-3 py-3'>
          <span className='text-body-2-medium text-text-secondary'>Total nas contas</span>
          <Money valor={total} tom={total < 0 ? 'erro' : 'neutro'} className='text-body-2-semibold tabular-nums' />
        </li>
      </ul>

      {saldos.length > LIMITE ? (
        <button
          type='button'
          onClick={() => setExpandido((v) => !v)}
          className='mt-2 px-1 text-caption-1-medium text-text-tertiary underline-offset-2 hover:underline'
        >
          {expandido ? 'Mostrar menos' : `Ver todas (${saldos.length})`}
        </button>
      ) : null}

      <p className='mt-2 px-1 text-caption-1-regular text-text-tertiary'>
        Lançamentos sem conta ficam de fora.
      </p>
    </section>
  );
}
