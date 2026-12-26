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
};


export function DataView<T>({ items, columns, itemKey, card, group, className, onItemClick, itemLabel }: {
  items: T[];
  columns: Column<T>[];
  itemKey: (item: T) => string;
  /** Linha do mobile. */
  card: (item: T) => ReactNode;
  /** Separa a lista do mobile em blocos; itens do mesmo bloco vêm em sequência. */
  group?: {
    key: (item: T) => string;
    title: (key: string) => string;
    side?: (items: T[]) => ReactNode;
  };
  className?: string;
  /** Abre o detalhe do item ao clicar/teclar. */
  onItemClick?: (item: T) => void;
  /** Rótulo acessível do item clicável. */
  itemLabel?: (item: T) => string;
}) {
  const clickable = Boolean(onItemClick);

  const sections: { key: string; title?: string; side?: ReactNode; items: T[] }[] = [];
  for (const item of items) {
    const key = group?.key(item) ?? '';
    const last = sections[sections.length - 1];
    if (last?.key === key) last.items.push(item);
    else sections.push({ key, title: group?.title(key), items: [item] });
  }
  if (group?.side) for (const section of sections) section.side = group.side(section.items);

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

      <div className='space-y-3 md:hidden'>
        {sections.map((section) => (
          <section key={section.key}>
            {section.title ? (
              <h3 className='mb-1.5 flex items-baseline justify-between gap-3 px-1 text-caption-1-medium text-text-tertiary'>
                <span className='first-letter:uppercase'>{section.title}</span>
                {section.side}
              </h3>
            ) : null}
            <ul className={cx(surfaceClass, 'divide-y divide-separator-border overflow-hidden')}>
              {section.items.map((item) => (
                <li key={itemKey(item)}>
                  <div
                    onClick={onItemClick ? () => onItemClick(item) : undefined}
                    onKeyDown={onItemClick ? (e) => onKey(e, item) : undefined}
                    tabIndex={onItemClick ? 0 : undefined}
                    role={onItemClick ? 'button' : undefined}
                    aria-haspopup={onItemClick ? 'dialog' : undefined}
                    aria-label={onItemClick ? itemLabel?.(item) : undefined}
                    className={cx(clickable && 'cursor-pointer outline-none transition-colors active:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring')}
                  >
                    {card(item)}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
