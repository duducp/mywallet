'use client';

import type { ComponentType, DOMAttributes, ReactElement } from 'react';
import { Focusable, type FocusableElement } from 'react-aria-components';
import { cx } from '@/utils/cx';
import { Tooltip, TooltipTrigger } from '@/components/base/tooltip/tooltip';

type Icone = ComponentType<{
  size?: number | string;
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

/**
 * Tooltip acessível para um único elemento interativo.
 *
 * O `TooltipTrigger` do React Aria entrega os handlers de hover/focus via
 * `FocusableProvider`; um `<button>` nativo não consome esse contexto. O
 * `Focusable` faz a ponte: clona o filho e mescla os props do trigger nele.
 */
export function ComTooltip({ rotulo, children, delay = 500 }: {
  rotulo: string;
  children: ReactElement;
  delay?: number;
}) {
  return (
    <TooltipTrigger delay={delay} closeDelay={0}>
      <Focusable>{children as ReactElement<DOMAttributes<FocusableElement>, string>}</Focusable>
      <Tooltip>{rotulo}</Tooltip>
    </TooltipTrigger>
  );
}

// Botão de ícone no padrão de app nativo: sem borda, área de toque generosa.
export function IconeBotao({ icone: Icone, rotulo, onClick, className, disabled, pressed, tamanho = 22 }: {
  icone: Icone;
  rotulo: string;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  pressed?: boolean;
  tamanho?: number;
}) {
  return (
    <ComTooltip rotulo={rotulo}>
      <button
        type='button'
        onClick={onClick}
        disabled={disabled}
        aria-label={rotulo}
        aria-pressed={pressed}
        className={cx(
          'grid size-11 shrink-0 place-items-center rounded-xl text-text-secondary transition-[background-color,color,transform] duration-150 outline-none hover:bg-background-tertiary-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring active:scale-95 active:bg-background-tertiary-default disabled:pointer-events-none disabled:opacity-40',
          className,
        )}
      >
        <Icone size={tamanho} aria-hidden />
      </button>
    </ComTooltip>
  );
}
