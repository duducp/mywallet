'use client';

import { useRef, type ComponentType, type KeyboardEvent } from 'react';
import { cx } from '@/utils/cx';

type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export function SegmentedControl<T extends string>({ value, options, onChange, label, className, expand = false }: {
  value: T;
  options: { value: T; label: string; icon?: IconComponent; ariaText?: string }[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
  expand?: boolean;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const current = options.findIndex((o) => o.value === value);
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const nextValue = (Math.max(current, 0) + delta + options.length) % options.length;
    onChange(options[nextValue].value);
    refs.current[nextValue]?.focus();
  }

  return (
    <div role='tablist' aria-label={label} className={cx('inline-flex rounded-xl bg-background-tertiary-default p-1', expand && 'flex w-full', className)}>
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => { refs.current[i] = el; }}
            type='button'
            role='tab'
            aria-selected={active}
            aria-label={o.ariaText}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={onKey}
            className={cx(
              'touch-area inline-flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg text-body-2-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
              expand ? 'flex-1 px-2' : 'px-3 sm:flex-none',
              active ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary',
            )}
          >
            {o.icon ? <o.icon className='size-4 shrink-0 max-[359px]:hidden' aria-hidden /> : null}
            <span className='min-w-0 truncate'>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
