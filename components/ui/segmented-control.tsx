'use client';

import type { ComponentType } from 'react';
import { cx } from '@/utils/cx';

type Icone = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export function SegmentedControl<T extends string>({ valor, opcoes, onChange, rotulo, className }: {
  valor: T;
  opcoes: { valor: T; rotulo: string; icone?: Icone }[];
  onChange: (valor: T) => void;
  rotulo: string;
  className?: string;
}) {
  return (
    <div role='tablist' aria-label={rotulo} className={cx('inline-flex rounded-xl bg-background-tertiary-default p-1', className)}>
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <button
            key={o.valor}
            type='button'
            role='tab'
            aria-selected={ativo}
            onClick={() => onChange(o.valor)}
            className={cx(
              'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-body-2-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
              ativo ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-tertiary hover:text-text-primary',
            )}
          >
            {o.icone ? <o.icone className='size-4' aria-hidden /> : null}
            {o.rotulo}
          </button>
        );
      })}
    </div>
  );
}
