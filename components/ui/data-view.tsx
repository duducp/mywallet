'use client';

import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

export type Coluna<T> = {
  chave: string;
  titulo: string;
  render: (item: T) => ReactNode;
  alinhamento?: 'esquerda' | 'direita';
  /** Coluna exibida no topo do card (mobile). */
  principal?: boolean;
};

export function DataView<T>({ itens, colunas, chave, acoes, card, className }: {
  itens: T[];
  colunas: Coluna<T>[];
  chave: (item: T) => string;
  acoes?: (item: T) => ReactNode;
  /** Card customizado para o mobile. Recebe as ações já montadas. */
  card?: (item: T, acoes: ReactNode) => ReactNode;
  className?: string;
}) {
  const principais = colunas.filter((c) => c.principal);
  const detalhes = colunas.filter((c) => !c.principal);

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
              </tr>
            </thead>
            <tbody>
              {itens.map((item) => (
                <tr key={chave(item)} className='group border-b border-separator-border transition-colors last:border-0 hover:bg-background-secondary-hover'>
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className='grid grid-cols-1 gap-3 md:hidden'>
        {itens.map((item) => {
          const acoesItem = acoes ? <div className='mt-4 flex gap-2'>{acoes(item)}</div> : null;
          if (card) return <div key={chave(item)}>{card(item, acoesItem)}</div>;
          return (
            <div key={chave(item)} className='rounded-3xl border border-border-button-default bg-background-secondary-default p-4 shadow-card'>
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
