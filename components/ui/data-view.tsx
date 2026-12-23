'use client';

import type { KeyboardEvent, ReactNode } from 'react';
import { AltArrowRightLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { surfaceClass } from '@/components/ui/surface';

export type Column<T> = {
  itemKey: string;
  title: string;
  render: (item: T) => ReactNode;
  alignment?: 'esquerda' | 'direita';
  /** Coluna exibida no topo do card (mobile). */
  main?: boolean;
};

export function DataView<T>({ items, columns, itemKey, actions, card, className, onItemClick, itemLabel }: {
  items: T[];
  columns: Column<T>[];
  itemKey: (item: T) => string;
  actions?: (item: T) => ReactNode;
  /** Card customizado para o mobile. Recebe as ações já montadas. */
  card?: (item: T, actions: ReactNode) => ReactNode;
  className?: string;
  /** Abre o detalhe do item ao clicar/teclar. */
  onItemClick?: (item: T) => void;
  /** Rótulo acessível do item clicável. */
  itemLabel?: (item: T) => string;
}) {
  const mainItems = columns.filter((c) => c.main);
  const details = columns.filter((c) => !c.main);
  const clickable = Boolean(onItemClick);

  function onKey(e: KeyboardEvent<HTMLElement>, item: T) {
    if (!onItemClick) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onItemClick(item);
  }

  return (
    <div className={className}>
      <div className='hidden overflow-hidden rounded-3xl border border-border-button-default bg-background-secondary-default md:block'>
        <div className='overflow-x-auto'>
          <table className='w-full min-w-[880px] border-collapse'>
            <thead>
              <tr className='border-b border-separator-border'>
                {columns.map((c) => (
                  <th
                    key={c.itemKey}
                    className={cx(
                      'whitespace-nowrap px-4 py-3 text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary',
                      c.alignment === 'direita' ? 'text-right' : 'text-left',
                    )}
                  >
                    {c.title}
                  </th>
                ))}
                {actions ? <th className='w-24 px-4 py-3'><span className='sr-only'>Ações</span></th> : null}
                {clickable ? <th className='w-10 px-2 py-3'><span className='sr-only'>Detalhes</span></th> : null}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={itemKey(item)}
                  onClick={onItemClick ? () => onItemClick(item) : undefined}
                  onKeyDown={onItemClick ? (e) => onKey(e, item) : undefined}
                  tabIndex={onItemClick ? 0 : undefined}
                  aria-label={onItemClick ? itemLabel?.(item) : undefined}
                  className={cx(
                    'group border-b border-separator-border transition-colors last:border-0 hover:bg-background-secondary-hover',
                    clickable && 'cursor-pointer outline-none focus-visible:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring',
                  )}
                >
                  {columns.map((c) => (
                    <td
                      key={c.itemKey}
                      className={cx(
                        'px-4 py-3 text-body-2-regular text-text-primary',
                        c.alignment === 'direita' ? 'text-right tabular-nums' : 'text-left',
                      )}
                    >
                      {c.render(item)}
                    </td>
                  ))}
                  {actions ? (
                    <td className='px-4 py-2'>
                      <div className='flex justify-end gap-1 md:opacity-0 md:transition-opacity md:group-hover:opacity-100 md:group-focus-within:opacity-100'>{actions(item)}</div>
                    </td>
                  ) : null}
                  {clickable ? (
                    <td className='px-2 py-3 text-right'>
                      <AltArrowRightLinear size={16} aria-hidden className='inline-block text-text-tertiary transition-transform group-hover:translate-x-0.5' />
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className='grid grid-cols-1 gap-5 md:hidden'>
        {items.map((item) => {
          const itemActions = actions ? <div className='mt-4 flex gap-2'>{actions(item)}</div> : null;
          const common = {
            key: itemKey(item),
            onClick: onItemClick ? () => onItemClick(item) : undefined,
            onKeyDown: onItemClick ? (e: KeyboardEvent<HTMLElement>) => onKey(e, item) : undefined,
            tabIndex: onItemClick ? 0 : undefined,
            role: onItemClick ? ('button' as const) : undefined,
            'aria-haspopup': onItemClick ? ('dialog' as const) : undefined,
            'aria-label': onItemClick ? itemLabel?.(item) : undefined,
          };
          if (card) {
            return (
              <div
                {...common}
                className={cx(
                  'rounded-3xl outline-none',
                  clickable && 'cursor-pointer focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                )}
              >
                {card(item, itemActions)}
              </div>
            );
          }
          return (
            <div
              {...common}
              className={cx(
                surfaceClass,
                'p-4',
                clickable && 'cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
              )}
            >
              {mainItems.map((c) => <div key={c.itemKey} className='mb-3'>{c.render(item)}</div>)}
              <dl className='grid grid-cols-2 gap-x-4 gap-y-2.5'>
                {details.map((c) => (
                  <div key={c.itemKey} className='min-w-0'>
                    <dt className='text-caption-1-regular text-text-tertiary'>{c.title}</dt>
                    <dd className='truncate text-body-2-medium text-text-primary'>{c.render(item)}</dd>
                  </div>
                ))}
              </dl>
              {itemActions}
            </div>
          );
        })}
      </div>
    </div>
  );
}
