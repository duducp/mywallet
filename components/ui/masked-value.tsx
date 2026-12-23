'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { cx } from '@/utils/cx';
import { useValues } from '@/lib/privacy';

const WAIT_MS = 250;
const TOLERANCE_PX = 6;

export function usePeek(canPeek: boolean) {
  const [peeking, setEspiando] = useState(false);
  const timer = useRef<number | null>(null);
  const startsAt = useRef<{ x: number; y: number } | null>(null);

  const cancel = useCallback(() => {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
    startsAt.current = null;
    setEspiando(false);
  }, []);

  useEffect(() => {
    if (!canPeek) cancel();
  }, [canPeek, cancel]);

  // Limpa o timer pendente ao desmontar.
  useEffect(() => () => {
    if (timer.current != null) window.clearTimeout(timer.current);
  }, []);

  const props = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (!canPeek) return;
      // Só o botão primário (esquerdo) revela; menu de contexto e botões
      // auxiliares do mouse ficam de fora.
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();
      startsAt.current = { x: e.clientX, y: e.clientY };
      if (timer.current != null) window.clearTimeout(timer.current);
      // Só revela depois de um toque/clique sustentado: um tap ou um scroll
      // não deve expor o valor.
      timer.current = window.setTimeout(() => {
        timer.current = null;
        setEspiando(true);
      }, WAIT_MS);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const i = startsAt.current;
      if (!i) return;
      if (Math.abs(e.clientX - i.x) > TOLERANCE_PX || Math.abs(e.clientY - i.y) > TOLERANCE_PX) {
        cancel();
      }
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onWheel: cancel,
    onContextMenu: (e: MouseEvent<HTMLElement>) => {
      if (canPeek) e.preventDefault();
    },
    onClick: (e: MouseEvent<HTMLElement>) => {
      if (canPeek) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };

  return { peeking, props };
}

type MaskedValueProps = {
  kind: 'brl' | 'qtd' | 'pct';
  value: number | null;
  sign?: boolean;
  decimals?: number;
  className?: string;
};

/**
 * Base compartilhada dos valores mascaráveis: aplica o gesto de segurar para
 * revelar, o aviso visual e o texto para leitores de tela.
 */
export function Maskable({ maskable, masked, props, className, label, children }: {
  maskable: boolean;
  masked: boolean;
  props: ReturnType<typeof usePeek>['props'];
  className?: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <span
      {...props}
      title={masked ? 'Mantenha pressionado para ver' : undefined}
      className={cx(
        'tabular-nums',
        maskable && 'cursor-pointer touch-manipulation select-none [-webkit-touch-callout:none]',
        masked && 'underline decoration-dotted underline-offset-2',
        className,
      )}
    >
      <span aria-hidden={masked ? true : undefined}>{children}</span>
      {masked ? <span className='sr-only'>{label}</span> : null}
    </span>
  );
}

export function MaskedValue({ kind, value, sign = true, decimals = 2, className }: MaskedValueProps) {
  const v = useValues();
  // Só há máscara (e gesto) quando existir valor real para esconder.
  const maskable = v.hidden && value != null && Number.isFinite(value);
  const { peeking, props } = usePeek(maskable);

  const real =
    kind === 'brl'
      ? v.marketBrl(value)
      : kind === 'qtd'
        ? v.visibleQty(value)
        : v.marketPct(value, { sign, decimals });

  const masked = maskable && !peeking;
  const text = peeking && v.hidden
    ? real
    : kind === 'brl'
      ? v.brl(value)
      : kind === 'qtd'
        ? v.qty(value)
        : v.pct(value, { sign, decimals });

  return (
    <Maskable maskable={maskable} masked={masked} props={props} className={className} label='Valor oculto'>
      {text}
    </Maskable>
  );
}
