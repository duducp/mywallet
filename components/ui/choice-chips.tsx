'use client';

import { useId, type ComponentType } from 'react';
import { cx } from '@/utils/cx';
import { FieldError } from '@/components/ui/form-layout';

type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

/**
 * Escolha única em chips que quebram linha: cabe mais opções que o
 * SegmentedControl sem cortar rótulo no celular.
 */
export function ChoiceChips<T extends string>({ label, value, options, onChange, error }: {
  label: string;
  value: T | '';
  options: { value: T; label: string; icon?: IconComponent }[];
  onChange: (value: T) => void;
  error?: string;
}) {
  const errorId = useId();
  return (
    <div role='group' aria-label={label} aria-describedby={error ? errorId : undefined} data-invalid={error ? true : undefined}>
      <p className='text-body-medium text-text-primary'>{label}</p>
      <div className='mt-1.5 flex flex-wrap gap-1.5'>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type='button'
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={cx(
                'touch-height inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-caption-1-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                active
                  ? 'border-accent-200 bg-accent-50 text-accent-700 dark:border-accent-800 dark:bg-accent-900/60 dark:text-accent-300'
                  : 'border-border-button-default text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
              )}
            >
              {option.icon ? <option.icon className='size-3.5' aria-hidden /> : null}
              {option.label}
            </button>
          );
        })}
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
