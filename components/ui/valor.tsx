'use client';

import { useEffect, useState, type MouseEvent, type PointerEvent, type KeyboardEvent } from 'react';
import { cx } from '@/utils/cx';
import { useValores } from '@/lib/privacidade';

export function useEspiar(oculto: boolean) {
  const [espiando, setEspiando] = useState(false);

  useEffect(() => {
    if (!oculto) setEspiando(false);
  }, [oculto]);

  const props = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (!oculto) return;
      e.stopPropagation();
      setEspiando(true);
    },
    onPointerUp: () => setEspiando(false),
    onPointerLeave: () => setEspiando(false),
    onPointerCancel: () => setEspiando(false),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (!oculto) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        setEspiando(true);
      }
    },
    onKeyUp: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Enter' || e.key === ' ') setEspiando(false);
    },
    onBlur: () => setEspiando(false),
    onContextMenu: (e: MouseEvent<HTMLElement>) => {
      if (oculto) e.preventDefault();
    },
    onClick: (e: MouseEvent<HTMLElement>) => {
      if (oculto) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };

  return { espiando, props };
}

export type ValorProps = {
  tipo: 'brl' | 'qtd' | 'pct';
  valor: number | null;
  sinal?: boolean;
  casas?: number;
  className?: string;
};

export function Valor({ tipo, valor, sinal = true, casas = 2, className }: ValorProps) {
  const v = useValores();
  const { espiando, props } = useEspiar(v.oculto);

  const real =
    tipo === 'brl'
      ? v.brlMercado(valor)
      : tipo === 'qtd'
        ? v.qtdVisivel(valor)
        : v.pctMercado(valor, { sinal, casas });

  const mascarado = v.oculto && !espiando;
  const texto = espiando && v.oculto
    ? real
    : tipo === 'brl'
      ? v.brl(valor)
      : tipo === 'qtd'
        ? v.qtd(valor)
        : v.pct(valor, { sinal, casas });

  return (
    <span
      {...props}
      role={mascarado ? 'button' : undefined}
      tabIndex={mascarado ? 0 : undefined}
      aria-label={mascarado ? 'Valor oculto. Mantenha pressionado para ver.' : undefined}
      title={mascarado ? 'Mantenha pressionado para ver' : undefined}
      className={cx(
        'tabular-nums',
        mascarado && 'cursor-pointer touch-manipulation select-none underline decoration-dotted underline-offset-2',
        className,
      )}
    >
      {texto}
    </span>
  );
}
