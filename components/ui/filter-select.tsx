'use client';

import { useEffect, useId, useMemo, useRef, useState, type ComponentType } from 'react';
import CryptoIcon from '@/components/ui/CryptoIcon';
import { Input } from '@/components/base/input/input';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import { brandKey } from '@/lib/brands';
import { cx } from '@/utils/cx';

export type FilterOption = {
  /** Valor salvo no campo. */
  value: string;
  /** Texto principal da opção (símbolo do ativo ou nome da plataforma). */
  label: string;
  /** Texto de apoio (nome do ativo, por exemplo). */
  detail?: string;
  /** Marca cujo logo acompanha a opção. */
  brand?: string;
  /** Símbolo do ativo cujo ícone acompanha a opção e o campo. */
  coin?: string;
};

type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

/**
 * Campo livre com uma lista filtrável logo abaixo. Digitar estreita as opções
 * (sem acento e sem caixa), e escolher uma delas preenche o campo. O texto
 * continua livre para ativos e plataformas que não estão na lista.
 */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  placeholder,
  hint,
  error,
  icon: Icon,
  limit = 6,
  quickLimit = 4,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
  placeholder?: string;
  hint?: string;
  error?: string;
  icon?: IconComponent;
  /** Quantas opções mostrar por vez; o restante aparece ao digitar. */
  limit?: number;
  /** Quantos atalhos ficam visíveis fora da lista (0 esconde os atalhos). */
  quickLimit?: number;
}) {
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [active, setActive] = useState(-1);
  // Ao só focar, mostra o começo da lista; o filtro vale enquanto a pessoa digita.
  const term = typing ? brandKey(value) : '';

  const selected = options.find((option) => brandKey(option.value) === brandKey(value));
  const selectedCoin = selected?.coin;

  // Atalhos fora da lista: primeiro o que a pessoa já usa (a ordem recebida),
  // sem repetir o valor atual.
  const quick = options
    .filter((option) => brandKey(option.value) !== brandKey(value))
    .slice(0, quickLimit);

  const filtered = useMemo(
    () =>
      options
        .filter((option) =>
          !term ||
          [option.value, option.label, option.detail ?? '', option.brand ?? ''].some((text) =>
            brandKey(text).includes(term),
          ),
        )
        .slice(0, limit),
    [options, term, limit],
  );

  // Toque/clique fora fecha; o foco sozinho não cobre o toque no mobile.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  function choose(option: FilterOption) {
    onChange(option.value);
    setTyping(false);
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      setOpen(false);
      setTyping(false);
      setActive(-1);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!open) {
        setOpen(true);
        return;
      }
      event.preventDefault();
      if (!filtered.length) return;
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) => {
        const next = current < 0 ? (delta > 0 ? 0 : filtered.length - 1) : current + delta;
        return Math.max(0, Math.min(filtered.length - 1, next));
      });
      return;
    }
    if (event.key === 'Enter' && open && active >= 0) {
      const option = filtered[active];
      if (!option) return;
      event.preventDefault();
      choose(option);
    }
  }

  return (
    <div
      ref={boxRef}
      onKeyDown={onKeyDown}
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
          setTyping(false);
        }
      }}
    >
      <div className='relative'>
        <Input
          label={label}
          value={value}
          onChange={(next) => {
            onChange(next);
            setActive(-1);
            setTyping(true);
            setOpen(true);
          }}
          placeholder={placeholder}
          hint={hint}
          leadingIcon={Icon}
          leadingAddon={
            selectedCoin ? (
              <CryptoIcon symbol={selectedCoin} dimension={18} />
            ) : selected?.brand ? (
              <BrandAvatar name={selected.brand} size={18} />
            ) : undefined
          }
          isInvalid={!!error}
          errorMessage={error}
          autoComplete='off'
        />

        {open && filtered.length > 0 ? (
          <ul
            id={listId}
            role='listbox'
            aria-label={`Sugestões de ${label}`}
            className='absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-border-button-default bg-background-primary-default p-1 shadow-xl'
          >
            {filtered.map((option, index) => (
              <li
                key={`${option.value}-${index}`}
                role='option'
                aria-selected={index === active}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
                className={cx(
                  'flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 transition-colors',
                  index === active
                    ? 'bg-background-tertiary-hover'
                    : 'hover:bg-background-tertiary-hover',
                )}
              >
                {option.coin ? (
                  <CryptoIcon symbol={option.coin} dimension={20} />
                ) : option.brand ? (
                  <BrandAvatar name={option.brand} size={20} />
                ) : null}
                <span className='min-w-0 flex-1'>
                  <span className='block truncate text-body-2-medium text-text-primary'>{option.label}</span>
                  {option.detail ? (
                    <span className='block truncate text-caption-1-regular text-text-tertiary'>{option.detail}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {quickLimit > 0 && quick.length > 0 ? (
        <div role='group' aria-label={`Sugestões de ${label}`} className='mt-1.5 flex flex-wrap gap-1.5'>
          {quick.map((option) => (
            <button
              key={option.value}
              type='button'
              onClick={() => choose(option)}
              className='touch-height inline-flex items-center gap-1.5 rounded-full border border-border-button-default py-1 pe-2.5 ps-1 text-caption-1-medium text-text-secondary transition-colors hover:bg-background-tertiary-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
            >
              {option.coin ? (
                <CryptoIcon symbol={option.coin} dimension={18} />
              ) : option.brand ? (
                <BrandAvatar name={option.brand} size={18} />
              ) : null}
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
