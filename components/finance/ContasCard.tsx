'use client';

import { useMemo, useState } from 'react';
import { WalletLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { Surface } from '@/components/ui/surface';
import { Money } from '@/components/ui/money';

export type SaldoConta = { account: string; balance: number };

const LIMITE = 5;

/**
 * Saldo por conta derivado do histórico. Cada linha filtra as movimentações da
 * aba Dinheiro pela conta; o total fica no rodapé.
 */
export function ContasCard({ saldos, ativa, onSelecionar }: {
  saldos: SaldoConta[];
  ativa: string;
  onSelecionar: (conta: string) => void;
}) {
  const [expandido, setExpandido] = useState(false);
  const total = useMemo(() => saldos.reduce((soma, conta) => soma + conta.balance, 0), [saldos]);
  const visiveis = expandido ? saldos : saldos.slice(0, LIMITE);
  const restantes = saldos.length - visiveis.length;

  return (
    <Surface className='mb-4 p-4'>
      <div className='flex items-center gap-2.5'>
        <span
          className='grid size-8 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
          aria-hidden
        >
          <WalletLinear size={16} />
        </span>
        <div className='min-w-0'>
          <p className='truncate text-caption-1-medium uppercase tracking-[0.08em] text-text-tertiary'>Saldo por conta</p>
          <p className='truncate text-caption-1-regular text-text-tertiary'>
            {saldos.length} {saldos.length === 1 ? 'conta' : 'contas'}
          </p>
        </div>
      </div>

      <ul className='mt-4 divide-y divide-separator-border border-t border-separator-border'>
        {visiveis.map(({ account, balance }) => {
          const selecionada = ativa === account;
          return (
            <li key={account}>
              <button
                type='button'
                aria-pressed={selecionada}
                onClick={() => onSelecionar(selecionada ? '' : account)}
                className='flex w-full items-center gap-3 rounded-lg py-2.5 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring'
              >
                <span
                  className={cx(
                    'grid size-8 shrink-0 place-items-center rounded-full text-caption-1-semibold',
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
      </ul>

      {saldos.length > LIMITE ? (
        <button
          type='button'
          onClick={() => setExpandido((v) => !v)}
          className='mt-2 text-caption-1-medium text-text-tertiary underline-offset-2 hover:underline'
        >
          {expandido ? 'Mostrar menos' : `Ver todas (${saldos.length})`}
        </button>
      ) : null}
      {!expandido && restantes > 0 ? <span className='sr-only'>mais {restantes} contas</span> : null}

      <div className='mt-3 flex items-center justify-between gap-3 border-t border-separator-border pt-3'>
        <span className='text-caption-1-regular text-text-tertiary'>Total nas contas</span>
        <Money
          valor={total}
          tom={total < 0 ? 'erro' : 'neutro'}
          className='text-body-2-semibold tabular-nums'
        />
      </div>
      <p className='mt-1 text-caption-1-regular text-text-tertiary'>Lançamentos sem conta ficam de fora.</p>
    </Surface>
  );
}
