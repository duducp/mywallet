'use client';

import { InfoCircleLinear } from 'solar-icon-set';
import type { MarketAnalysis } from '@/lib/analysis';
import { fmtDayMonthTime } from '@/lib/format';
import { Surface } from '@/components/ui/surface';
import { CryptoHighlightText } from '@/components/analysis/highlights';

/** Resumo da IA, destaques calculados no servidor e alertas da carteira. */
export function Overview({ analysis }: { analysis: MarketAnalysis }) {
  return (
    <Surface id='overview' className='scroll-mt-24 p-5'>
      <h2 className='text-title-3-semibold text-text-primary'>Panorama</h2>
      <p className='mt-2 text-body-2-regular text-text-secondary'>{analysis.resumo}</p>
      <p className='mt-1 text-caption-1-regular text-text-tertiary'>{analysis.diversificacao}</p>

      {(analysis.destaques ?? []).length ? (
        <ul className='mt-3 space-y-1.5 border-t border-separator-border pt-3'>
          {(analysis.destaques ?? []).map((item, position) => (
            <li key={position} className='flex items-start gap-2 text-body-2-regular text-text-secondary'>
              <InfoCircleLinear size={14} className='mt-0.5 shrink-0 text-foreground-icon-tertiary' aria-hidden />
              <span className='min-w-0'><CryptoHighlightText d={item} /></span>
            </li>
          ))}
        </ul>
      ) : null}

      {analysis.alertas.length ? (
        <ul className='mt-3 space-y-1.5 border-t border-separator-border pt-3'>
          {analysis.alertas.map((alert) => (
            <li key={alert} className='flex items-start gap-2 text-caption-1-regular text-text-secondary'>
              <InfoCircleLinear size={14} className='mt-0.5 shrink-0 text-state-warning-text' aria-hidden />
              {alert}
            </li>
          ))}
        </ul>
      ) : null}

      <p className='mt-3 text-caption-1-regular text-text-tertiary'>
        Gerado em {fmtDayMonthTime(analysis.geradoEm)}
      </p>
    </Surface>
  );
}
