'use client';

import { useMemo } from 'react';
import { cx } from '@/utils/cx';
import type { PontoPreco } from '@/lib/historico-carteira';

/**
 * Minigráfico de tendência com o histórico real de 7 dias. É decorativo:
 * a variação em texto ao lado carrega a informação para leitores de tela.
 */
export function Sparkline({ pontos, positivo, className }: {
  pontos: PontoPreco[] | undefined;
  positivo: boolean;
  className?: string;
}) {
  const largura = 56;
  const altura = 24;

  const caminho = useMemo(() => {
    if (!pontos || pontos.length < 2) return null;
    const valores = pontos.map((p) => p[1]);
    const min = Math.min(...valores);
    const max = Math.max(...valores);
    const faixa = max - min || 1;
    const passo = largura / (pontos.length - 1);
    const coords = valores.map((valor, i) => ({
      x: i * passo,
      y: altura - 2 - ((valor - min) / faixa) * (altura - 4),
    }));
    const linha = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    return {
      linha,
      area: `${linha} L${largura},${altura} L0,${altura} Z`,
    };
  }, [pontos]);

  if (!caminho) return null;

  return (
    <svg
      width={largura}
      height={altura}
      viewBox={`0 0 ${largura} ${altura}`}
      className={cx(
        'shrink-0',
        positivo ? 'text-state-success-text' : 'text-text-error-primary',
        className,
      )}
      aria-hidden
    >
      <path d={caminho.area} fill='currentColor' fillOpacity='0.12' />
      <path
        d={caminho.linha}
        fill='none'
        stroke='currentColor'
        strokeWidth='1.5'
        strokeLinecap='round'
        strokeLinejoin='round'
        vectorEffect='non-scaling-stroke'
      />
    </svg>
  );
}
