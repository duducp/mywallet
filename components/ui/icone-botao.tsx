'use client';

import type { ComponentType } from 'react';
import { cx } from '@/utils/cx';

type Icone = ComponentType<{
  size?: number | string;
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

// Botão de ícone no padrão de app nativo: sem borda, área de toque generosa.
export function IconeBotao({ icone: Icone, rotulo, onClick, className, disabled, tamanho = 22 }: {
  icone: Icone;
  rotulo: string;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  tamanho?: number;
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      disabled={disabled}
      aria-label={rotulo}
      title={rotulo}
      className={cx(
        'grid size-10 shrink-0 place-items-center rounded-full text-text-secondary transition-[background-color,color,transform] duration-150 hover:bg-background-tertiary-hover hover:text-text-primary active:scale-95 active:bg-background-tertiary-default disabled:pointer-events-none disabled:opacity-40',
        className,
      )}
    >
      <Icone size={tamanho} aria-hidden />
    </button>
  );
}
