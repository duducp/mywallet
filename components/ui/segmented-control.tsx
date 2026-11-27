'use client';

import { useRef, type ComponentType, type KeyboardEvent } from 'react';
import { cx } from '@/utils/cx';

type Icone = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export function SegmentedControl<T extends string>({ valor, opcoes, onChange, rotulo, className, expandir = false }: {
  valor: T;
  opcoes: { valor: T; rotulo: string; icone?: Icone }[];
  onChange: (valor: T) => void;
  rotulo: string;
  className?: string;
  expandir?: boolean;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function aoTeclar(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const atual = opcoes.findIndex((o) => o.valor === valor);
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const proximo = (Math.max(atual, 0) + delta + opcoes.length) % opcoes.length;
    onChange(opcoes[proximo].valor);
    refs.current[proximo]?.focus();
  }

  return (
    <div role='tablist' aria-label={rotulo} className={cx('inline-flex rounded-xl bg-segmented-control-background p-1', expandir && 'flex w-full', className)}>
      {opcoes.map((o, i) => {
        const ativo = o.valor === valor;
        return (
          <button
            key={o.valor}
            ref={(el) => { refs.current[i] = el; }}
            type='button'
            role='tab'
            aria-selected={ativo}
            tabIndex={ativo ? 0 : -1}
            onClick={() => onChange(o.valor)}
            onKeyDown={aoTeclar}
            className={cx(
              'inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-body-2-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
              expandir ? 'flex-1' : 'sm:flex-none',
              ativo ? 'bg-segmented-control-selected-background text-text-primary shadow-xs' : 'text-text-tertiary hover:text-text-primary',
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
