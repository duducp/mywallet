'use client';

import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';
import { Spinner } from '@/components/ui/spinner';

export function LinhaConta({ email, atual = false, carregando = false, ocupado = false, descricao, acao, onSelecionar, className }: {
  email: string;
  atual?: boolean;
  carregando?: boolean;
  ocupado?: boolean;
  descricao?: string;
  acao?: ReactNode;
  onSelecionar?: () => void;
  className?: string;
}) {
  const rotulo = carregando ? 'Trocando…' : descricao ?? (atual ? 'Conta atual' : 'Trocar para esta conta');
  const conteudo = (
    <>
      <span className={cx(
        'grid size-9 shrink-0 place-items-center rounded-full text-caption-1-semibold',
        atual
          ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
          : 'bg-background-tertiary-default text-text-primary',
      )}>
        {(email[0] ?? '?').toUpperCase()}
      </span>
      <span className='min-w-0 flex-1'>
        <span className='block truncate text-body-2-medium text-text-primary' title={email}>{email}</span>
        <span className='block text-caption-1-regular text-text-tertiary'>{rotulo}</span>
      </span>
      {carregando ? <Spinner className='size-4 shrink-0' /> : null}
    </>
  );

  return (
    <div className={cx(
      'flex items-center gap-3 rounded-xl border px-3 py-2.5',
      atual
        ? 'border-accent-200 bg-accent-50 dark:border-accent-900 dark:bg-accent-900/60'
        : 'border-border-button-default',
      className,
    )}>
      {onSelecionar ? (
        <button
          type='button'
          onClick={onSelecionar}
          disabled={ocupado}
          aria-current={atual ? 'true' : undefined}
          aria-busy={carregando}
          className='flex min-w-0 flex-1 items-center gap-3 rounded-lg text-start outline-none transition-opacity disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-border-focus-ring'
        >
          {conteudo}
        </button>
      ) : (
        <div className='flex min-w-0 flex-1 items-center gap-3'>{conteudo}</div>
      )}
      {acao ? <div className='flex shrink-0 items-center gap-1'>{acao}</div> : null}
    </div>
  );
}
