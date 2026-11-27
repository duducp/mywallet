'use client';

import { brl } from '@/lib/supabase';

export type ItemTicker = { simbolo: string; preco: number; variacao: number | null };

export default function TickerPrecos({ itens }: { itens: ItemTicker[] }) {
  if (!itens.length) return null;

  const grupo = (oculto: boolean) => (
    <div className='flex shrink-0 items-center gap-6 pr-6' aria-hidden={oculto || undefined}>
      {itens.map((it) => (
        <div key={it.simbolo} className='flex items-center gap-2 whitespace-nowrap'>
          <span className='text-body-2-semibold text-text-primary'>{it.simbolo}</span>
          <span className='text-body-2-regular tabular-nums text-text-secondary'>{brl(it.preco)}</span>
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
    <div className='group mb-4 overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default py-2.5'>
      <div className='ticker-track group-hover:[animation-play-state:paused]'>
        {grupo(false)}
        {grupo(true)}
      </div>
    </div>
  );
}
