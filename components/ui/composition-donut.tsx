'use client';

import { useMemo } from 'react';
import { cx } from '@/utils/cx';
import { useValores } from '@/lib/privacidade';
import { Valor } from '@/components/ui/valor';

export type DonutItem = { rotulo: string; valor: number };

const CORES = [
  'var(--color-chart-1)',
  'var(--color-chart-2)',
  'var(--color-chart-3)',
  'var(--color-chart-4)',
  'var(--color-chart-5)',
];
const COR_EXTRA = 'var(--color-neutral-400)';
const MAX_FATIAS = 6;
const R = 44;
const CIRC = 2 * Math.PI * R;
const LADO = 120;
const ESPESSURA = 13;

/**
 * Rosca de composição: quanto cada conta/ativo representa do total. Acima de
 * seis itens o resto entra em “Outros”. Valores respeitam o olho.
 */
export function CompositionDonut({ itens, rotulo, className }: {
  itens: DonutItem[];
  rotulo: string;
  className?: string;
}) {
  const v = useValores();

  const dados = useMemo(() => {
    const validos = itens.filter((item) => Number.isFinite(item.valor) && item.valor > 0).sort((a, b) => b.valor - a.valor);
    if (validos.length > MAX_FATIAS) {
      const topo = validos.slice(0, MAX_FATIAS - 1);
      const resto = validos.slice(MAX_FATIAS - 1).reduce((soma, item) => soma + item.valor, 0);
      if (resto > 0) topo.push({ rotulo: 'Outros', valor: resto });
      return topo;
    }
    return validos;
  }, [itens]);

  const total = useMemo(() => dados.reduce((soma, item) => soma + item.valor, 0), [dados]);
  if (dados.length < 2 || total <= 0) return null;

  const totalCurto = (() => {
    if (v.oculto) return v.brl(total);
    const abs = Math.abs(total);
    if (abs >= 1_000_000) return `R$ ${(total / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
    if (abs >= 1000) return `R$ ${(total / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
    return v.brl(total);
  })();

  let acumulado = 0;
  const fatias = dados.map((item, indice) => {
    const comprimento = (item.valor / total) * CIRC;
    const fatia = {
      ...item,
      cor: item.rotulo === 'Outros' ? COR_EXTRA : CORES[indice % CORES.length],
      pct: (item.valor / total) * 100,
      comprimento,
      offset: acumulado,
    };
    acumulado += comprimento;
    return fatia;
  });

  return (
    <div className={cx('flex flex-col gap-4 sm:flex-row sm:items-center', className)}>
      <svg
        width={LADO}
        height={LADO}
        viewBox={`0 0 ${LADO} ${LADO}`}
        className='shrink-0 self-center'
        role='img'
        aria-label={rotulo}
      >
        <circle cx={LADO / 2} cy={LADO / 2} r={R} fill='none' stroke='var(--color-background-tertiary-default)' strokeWidth={ESPESSURA} />
        {fatias.map((fatia) => (
          <circle
            key={fatia.rotulo}
            cx={LADO / 2}
            cy={LADO / 2}
            r={R}
            fill='none'
            stroke={fatia.cor}
            strokeWidth={ESPESSURA}
            strokeDasharray={`${Math.max(0, fatia.comprimento - 2)} ${CIRC}`}
            strokeDashoffset={-fatia.offset}
            transform={`rotate(-90 ${LADO / 2} ${LADO / 2})`}
          >
            <title>{`${fatia.rotulo}: ${v.brl(fatia.valor)} (${fatia.pct.toFixed(0)}%)`}</title>
          </circle>
        ))}
        <text x={LADO / 2} y={LADO / 2 - 4} textAnchor='middle' fontSize='8.5' className='fill-text-tertiary'>
          Total
        </text>
        <text x={LADO / 2} y={LADO / 2 + 8} textAnchor='middle' fontSize='10' fontWeight='600' className='fill-text-primary'>
          {totalCurto}
        </text>
      </svg>

      <ul className='grid min-w-0 flex-1 gap-x-6 gap-y-1.5 sm:max-w-[560px] sm:grid-cols-2'>
        {fatias.map((fatia) => (
          <li key={fatia.rotulo} className='flex min-w-0 items-center gap-2 text-caption-1-regular'>
            <span className='size-2.5 shrink-0 rounded-full' style={{ background: fatia.cor }} aria-hidden />
            <span className='min-w-0 flex-1 truncate text-text-secondary'>{fatia.rotulo}</span>
            <span className='shrink-0 tabular-nums text-text-tertiary'>
              <Valor tipo='brl' valor={fatia.valor} /> · {fatia.pct.toFixed(0).replace('.', ',')}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
