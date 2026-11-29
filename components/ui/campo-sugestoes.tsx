'use client';

import type { ComponentType } from 'react';
import { Input } from '@/components/base/input/input';

// Alternativa mobile-friendly ao combobox: campo livre + chips de sugestões.
export function CampoSugestoes({ label, value, onChange, sugestoes, placeholder, hint, icone, erro }: {
  label: string;
  value: string;
  onChange: (valor: string) => void;
  sugestoes: string[];
  placeholder?: string;
  hint?: string;
  icone?: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  erro?: string;
}) {
  const termo = value.trim().toLowerCase();
  const filtradas = sugestoes
    .filter((s) => s && s.toLowerCase() !== termo && (!termo || s.toLowerCase().includes(termo)))
    .slice(0, 6);

  return (
    <div>
      <Input
        label={label}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        hint={hint}
        leadingIcon={icone}
        isInvalid={!!erro}
        errorMessage={erro}
        autoComplete='off'
      />
      {filtradas.length > 0 ? (
        <div role='group' aria-label='Sugestões' className='mt-1.5 flex flex-wrap gap-1.5'>
          {filtradas.map((s) => (
            <button
              key={s}
              type='button'
              onClick={() => onChange(s)}
              className='rounded-full border border-border-button-default px-2.5 py-1 text-caption-1-medium text-text-secondary transition-colors hover:bg-background-tertiary-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
            >
              {s}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
