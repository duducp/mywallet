'use client';

import { brl } from '@/lib/supabase';

export type ItemTicker = {
  simbolo: string;
  preco: number;
  variacao: number | null;
};

export default function TickerPrecos({ itens }: { itens: ItemTicker[] }) {
  if (!itens.length) return null;

  const grupo = (oculto: boolean) => (
    <div className='flex shrink-0 items-center gap-2 py-2 ps-2' aria-hidden={oculto || undefined}>
      {itens.map((it) => (
        <div
          key={it.simbolo}
          className='flex shrink-0 items-center gap-2.5 rounded-xl bg-background-primary-default px-3 py-2'
        >
          <span className='text-caption-1-semibold text-text-tertiary'>{it.simbolo}</span>
          <span className='text-body-2-medium tabular-nums text-text-primary'>{brl(it.preco)}</span>
          {it.variacao != null ? (
            <span className={`text-caption-1-semibold tabular-nums ${it.variacao >= 0 ? 'text-state-success-text' : 'text-text-error-primary'}`}>
              {it.variacao >= 0 ? '+' : ''}{it.variacao.toFixed(2)}%
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );

  return (
    <div className='group relative mb-4 overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default'>
      <div
        className='ticker-track flex w-max group-hover:[animation-play-state:paused] group-active:[animation-play-state:paused]'
        style={{ animationDuration: `${Math.max(22, itens.length * 6)}s` }}
      >
        {grupo(false)}
        {grupo(true)}
      </div>
      <div className='pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-background-secondary-default to-transparent' />
      <div className='pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background-secondary-default to-transparent' />
    </div>
  );
}
