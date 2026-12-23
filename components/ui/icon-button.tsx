'use client';

import type { ComponentType, DOMAttributes, ReactElement } from 'react';
import { Focusable, type FocusableElement } from 'react-aria-components';
import { cx } from '@/utils/cx';
import { Tooltip, TooltipTrigger } from '@/components/base/tooltip/tooltip';

type IconComponent = ComponentType<{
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
export function WithTooltip({ label, children, delay = 500 }: {
  label: string;
  children: ReactElement;
  delay?: number;
}) {
  return (
    <TooltipTrigger delay={delay} closeDelay={0}>
      <Focusable>{children as ReactElement<DOMAttributes<FocusableElement>, string>}</Focusable>
      <Tooltip>{label}</Tooltip>
    </TooltipTrigger>
  );
}

// Botão de ícone no padrão de app nativo: sem borda, área de toque generosa.
export function IconButton({ icon: IconComponent, label, onClick, className, disabled, pressed, dimension = 22 }: {
  icon: IconComponent;
  label: string;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  pressed?: boolean;
  dimension?: number;
}) {
  return (
    <WithTooltip label={label}>
      <button
        type='button'
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        aria-pressed={pressed}
        className={cx(
          'grid size-11 shrink-0 place-items-center rounded-xl text-text-secondary transition-[background-color,color,transform] duration-150 outline-none hover:bg-background-tertiary-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring active:scale-95 active:bg-background-tertiary-default disabled:pointer-events-none disabled:opacity-40',
          className,
        )}
      >
        <IconComponent size={dimension} aria-hidden />
      </button>
    </WithTooltip>
  );
}
