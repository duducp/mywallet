'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { cx } from '@/utils/cx';
import { useValores } from '@/lib/privacidade';

const ESPERA_MS = 250;
const TOLERANCIA_PX = 6;

export function useEspiar(podeEspiar: boolean) {
  const [espiando, setEspiando] = useState(false);
  const timer = useRef<number | null>(null);
  const inicio = useRef<{ x: number; y: number } | null>(null);

  const cancelar = useCallback(() => {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
    inicio.current = null;
    setEspiando(false);
  }, []);

  useEffect(() => {
    if (!podeEspiar) cancelar();
  }, [podeEspiar, cancelar]);

  // Limpa o timer pendente ao desmontar.
  useEffect(() => () => {
    if (timer.current != null) window.clearTimeout(timer.current);
  }, []);

  const props = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (!podeEspiar) return;
      // Só o botão primário (esquerdo) revela; menu de contexto e botões
      // auxiliares do mouse ficam de fora.
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();
      inicio.current = { x: e.clientX, y: e.clientY };
      if (timer.current != null) window.clearTimeout(timer.current);
      // Só revela depois de um toque/clique sustentado: um tap ou um scroll
      // não deve expor o valor.
      timer.current = window.setTimeout(() => {
        timer.current = null;
        setEspiando(true);
      }, ESPERA_MS);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const i = inicio.current;
      if (!i) return;
      if (Math.abs(e.clientX - i.x) > TOLERANCIA_PX || Math.abs(e.clientY - i.y) > TOLERANCIA_PX) {
        cancelar();
      }
    },
    onPointerUp: cancelar,
    onPointerLeave: cancelar,
    onPointerCancel: cancelar,
    onWheel: cancelar,
    onContextMenu: (e: MouseEvent<HTMLElement>) => {
      if (podeEspiar) e.preventDefault();
    },
    onClick: (e: MouseEvent<HTMLElement>) => {
      if (podeEspiar) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };

  return { espiando, props };
}

type ValorProps = {
  tipo: 'brl' | 'qtd' | 'pct';
  valor: number | null;
  sinal?: boolean;
  casas?: number;
  className?: string;
};

/**
 * Base compartilhada dos valores mascaráveis: aplica o gesto de segurar para
 * revelar, o aviso visual e o texto para leitores de tela.
 */
export function Mascaravel({ mascaravel, mascarado, props, className, rotulo, children }: {
  mascaravel: boolean;
  mascarado: boolean;
  props: ReturnType<typeof useEspiar>['props'];
  className?: string;
  rotulo: string;
  children: ReactNode;
}) {
  return (
    <span
      {...props}
      title={mascarado ? 'Mantenha pressionado para ver' : undefined}
      className={cx(
        'tabular-nums',
        mascaravel && 'cursor-pointer touch-manipulation select-none [-webkit-touch-callout:none]',
        mascarado && 'underline decoration-dotted underline-offset-2',
        className,
      )}
    >
      <span aria-hidden={mascarado ? true : undefined}>{children}</span>
      {mascarado ? <span className='sr-only'>{rotulo}</span> : null}
    </span>
  );
}

export function Valor({ tipo, valor, sinal = true, casas = 2, className }: ValorProps) {
  const v = useValores();
  // Só há máscara (e gesto) quando existir valor real para esconder.
  const mascaravel = v.oculto && valor != null && Number.isFinite(valor);
  const { espiando, props } = useEspiar(mascaravel);

  const real =
    tipo === 'brl'
      ? v.brlMercado(valor)
      : tipo === 'qtd'
        ? v.qtdVisivel(valor)
        : v.pctMercado(valor, { sinal, casas });

  const mascarado = mascaravel && !espiando;
  const texto = espiando && v.oculto
    ? real
    : tipo === 'brl'
      ? v.brl(valor)
      : tipo === 'qtd'
        ? v.qtd(valor)
        : v.pct(valor, { sinal, casas });

  return (
    <Mascaravel mascaravel={mascaravel} mascarado={mascarado} props={props} className={className} rotulo='Valor oculto'>
      {texto}
    </Mascaravel>
  );
}
