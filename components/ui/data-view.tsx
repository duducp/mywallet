'use client';

import type { KeyboardEvent, ReactNode } from 'react';
import { AltArrowRightLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';

export type Coluna<T> = {
  chave: string;
  titulo: string;
  render: (item: T) => ReactNode;
  alinhamento?: 'esquerda' | 'direita';
  /** Coluna exibida no topo do card (mobile). */
  principal?: boolean;
};

export function DataView<T>({ itens, colunas, chave, acoes, card, className, onItemClick, rotuloItem }: {
  itens: T[];
  colunas: Coluna<T>[];
  chave: (item: T) => string;
  acoes?: (item: T) => ReactNode;
  /** Card customizado para o mobile. Recebe as ações já montadas. */
  card?: (item: T, acoes: ReactNode) => ReactNode;
  className?: string;
  /** Abre o detalhe do item ao clicar/teclar. */
  onItemClick?: (item: T) => void;
  /** Rótulo acessível do item clicável. */
  rotuloItem?: (item: T) => string;
}) {
  const principais = colunas.filter((c) => c.principal);
  const detalhes = colunas.filter((c) => !c.principal);
  const clicavel = Boolean(onItemClick);

  function aoTeclar(e: KeyboardEvent<HTMLElement>, item: T) {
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
                {colunas.map((c) => (
                  <th
                    key={c.chave}
                    className={cx(
                      'whitespace-nowrap px-4 py-3 text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary',
                      c.alinhamento === 'direita' ? 'text-right' : 'text-left',
                    )}
                  >
                    {c.titulo}
                  </th>
                ))}
                {acoes ? <th className='w-24 px-4 py-3'><span className='sr-only'>Ações</span></th> : null}
                {clicavel ? <th className='w-10 px-2 py-3'><span className='sr-only'>Detalhes</span></th> : null}
              </tr>
            </thead>
            <tbody>
              {itens.map((item) => (
                <tr
                  key={chave(item)}
                  onClick={onItemClick ? () => onItemClick(item) : undefined}
                  onKeyDown={onItemClick ? (e) => aoTeclar(e, item) : undefined}
                  tabIndex={onItemClick ? 0 : undefined}
                  aria-label={onItemClick ? rotuloItem?.(item) : undefined}
                  className={cx(
                    'group border-b border-separator-border transition-colors last:border-0 hover:bg-background-secondary-hover',
                    clicavel && 'cursor-pointer outline-none focus-visible:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring',
                  )}
                >
                  {colunas.map((c) => (
                    <td
                      key={c.chave}
                      className={cx(
                        'px-4 py-3 text-body-2-regular text-text-primary',
                        c.alinhamento === 'direita' ? 'text-right tabular-nums' : 'text-left',
                      )}
                    >
                      {c.render(item)}
                    </td>
                  ))}
                  {acoes ? (
                    <td className='px-4 py-2'>
                      <div className='flex justify-end gap-1 md:opacity-0 md:transition-opacity md:group-hover:opacity-100 md:group-focus-within:opacity-100'>{acoes(item)}</div>
                    </td>
                  ) : null}
                  {clicavel ? (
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

      <div className='grid grid-cols-1 gap-3 md:hidden'>
        {itens.map((item) => {
          const acoesItem = acoes ? <div className='mt-4 flex gap-2'>{acoes(item)}</div> : null;
          const comum = {
            key: chave(item),
            onClick: onItemClick ? () => onItemClick(item) : undefined,
            onKeyDown: onItemClick ? (e: KeyboardEvent<HTMLElement>) => aoTeclar(e, item) : undefined,
            tabIndex: onItemClick ? 0 : undefined,
            role: onItemClick ? ('button' as const) : undefined,
            'aria-haspopup': onItemClick ? ('dialog' as const) : undefined,
            'aria-label': onItemClick ? rotuloItem?.(item) : undefined,
          };
          if (card) {
            return (
              <div
                {...comum}
                className={cx(
                  'rounded-3xl outline-none',
                  clicavel && 'cursor-pointer focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                )}
              >
                {card(item, acoesItem)}
              </div>
            );
          }
          return (
            <div
              {...comum}
              className={cx(
                'rounded-3xl border border-border-button-default bg-background-secondary-default p-4 shadow-card',
                clicavel && 'cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
              )}
            >
              {principais.map((c) => <div key={c.chave} className='mb-3'>{c.render(item)}</div>)}
              <dl className='grid grid-cols-2 gap-x-4 gap-y-2.5'>
                {detalhes.map((c) => (
                  <div key={c.chave} className='min-w-0'>
                    <dt className='text-caption-1-regular text-text-tertiary'>{c.titulo}</dt>
                    <dd className='truncate text-body-2-medium text-text-primary'>{c.render(item)}</dd>
                  </div>
                ))}
              </dl>
              {acoesItem}
            </div>
          );
        })}
      </div>
    </div>
  );
}
