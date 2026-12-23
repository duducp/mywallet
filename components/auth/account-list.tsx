'use client';

import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';
import { Spinner } from '@/components/ui/spinner';

export function AccountRow({ email, current = false, loading = false, busy = false, description, action, onSelect, className }: {
  email: string;
  current?: boolean;
  loading?: boolean;
  busy?: boolean;
  description?: string;
  action?: ReactNode;
  onSelect?: () => void;
  className?: string;
}) {
  const label = loading ? 'Trocando…' : description ?? (current ? 'Conta atual' : 'Trocar para esta conta');
  const body = (
    <>
      <span className={cx(
        'grid size-9 shrink-0 place-items-center rounded-full text-caption-1-semibold',
        current
          ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
          : 'bg-background-tertiary-default text-text-primary',
      )}>
        {(email[0] ?? '?').toUpperCase()}
      </span>
      <span className='min-w-0 flex-1'>
        <span className='block truncate text-body-2-medium text-text-primary' title={email}>{email}</span>
        <span className='block text-caption-1-regular text-text-tertiary'>{label}</span>
      </span>
      {loading ? <Spinner className='size-4 shrink-0' /> : null}
    </>
  );

  return (
    <div className={cx(
      'flex items-center gap-3 rounded-xl border px-3 py-2.5',
      current
        ? 'border-accent-200 bg-accent-50 dark:border-accent-900 dark:bg-accent-900/60'
        : 'border-border-button-default',
      className,
    )}>
      {onSelect ? (
        <button
          type='button'
          onClick={onSelect}
          disabled={busy}
          aria-current={current ? 'true' : undefined}
          aria-busy={loading}
          className='flex min-w-0 flex-1 items-center gap-3 rounded-lg text-start outline-none transition-opacity disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-border-focus-ring'
        >
          {body}
        </button>
      ) : (
        <div className='flex min-w-0 flex-1 items-center gap-3'>{body}</div>
      )}
      {action ? <div className='flex shrink-0 items-center gap-1'>{action}</div> : null}
    </div>
  );
}
