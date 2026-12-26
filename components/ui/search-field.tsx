'use client';

import { MagniferLinear } from 'solar-icon-set';
import { Input } from '@/components/base/input/input';

/** Campo de busca das listas; Esc limpa pelo próprio `type='search'`. */
export function SearchField({ value, onChange, label, placeholder, className }: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  className?: string;
}) {
  return (
    <Input
      type='search'
      aria-label={label}
      placeholder={placeholder}
      leadingIcon={MagniferLinear}
      value={value}
      onChange={onChange}
      autoComplete='off'
      className={className}
    />
  );
}
