'use client';

import type { ComponentType } from 'react';
import { brandByName, brandKey, type Brand } from '@/lib/brands';
import { Input } from '@/components/base/input/input';
import { BrandAvatar } from '@/components/ui/brand-avatar';

// Alternativa mobile-friendly ao combobox: campo livre + chips de sugestões.
// As marcas conhecidas entram como opção com logo, junto das já usadas.
export function CampoSugestoes({ label, value, onChange, sugestoes, brands = [], placeholder, hint, icone, erro }: {
  label: string;
  value: string;
  onChange: (valor: string) => void;
  sugestoes: string[];
  brands?: Brand[];
  placeholder?: string;
  hint?: string;
  icone?: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  erro?: string;
}) {
  const termo = brandKey(value);
  const usadas = sugestoes
    .filter((s) => s && brandKey(s) !== termo && (!termo || brandKey(s).includes(termo)))
    .slice(0, 6);
  const jaSugeridas = new Set(sugestoes.map(brandKey));
  const curadas = brands
    .filter((brand) => !jaSugeridas.has(brandKey(brand.name)))
    .filter((brand) => !termo || brandKey(brand.name).includes(termo))
    .slice(0, 8);
  const opcoes = [
    ...usadas.map((nome) => ({ nome })),
    ...curadas.map((brand) => ({ nome: brand.name })),
  ].slice(0, 10);

  return (
    <div>
      <Input
        label={label}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        hint={hint}
        leadingIcon={brandByName(value) ? undefined : icone}
        leadingAddon={brandByName(value) ? <BrandAvatar name={value} size={18} /> : undefined}
        isInvalid={!!erro}
        errorMessage={erro}
        autoComplete='off'
      />
      {opcoes.length > 0 ? (
        <div role='group' aria-label='Sugestões' className='mt-1.5 flex flex-wrap gap-1.5'>
          {opcoes.map(({ nome }) => (
            <button
              key={nome}
              type='button'
              onClick={() => onChange(nome)}
              className='inline-flex items-center gap-1.5 rounded-full border border-border-button-default py-1 pe-2.5 ps-1 text-caption-1-medium text-text-secondary transition-colors hover:bg-background-tertiary-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
            >
              <BrandAvatar name={nome} size={18} />
              {nome}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
