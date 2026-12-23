'use client';

import { InfoCircleLinear } from 'solar-icon-set';
import type { AnaliseMercado } from '@/lib/analise';
import { fmtDiaMesHora } from '@/lib/formato';
import { Surface } from '@/components/ui/surface';
import { TextoDestaqueCripto } from '@/components/analysis/destaques';

/** Resumo da IA, destaques calculados no servidor e alertas da carteira. */
export function Panorama({ analise }: { analise: AnaliseMercado }) {
  return (
    <Surface id='panorama' className='scroll-mt-24 p-5'>
      <h2 className='text-title-3-semibold text-text-primary'>Panorama</h2>
      <p className='mt-2 text-body-2-regular text-text-secondary'>{analise.resumo}</p>
      <p className='mt-1 text-caption-1-regular text-text-tertiary'>{analise.diversificacao}</p>

      {(analise.destaques ?? []).length ? (
        <ul className='mt-3 space-y-1.5 border-t border-separator-border pt-3'>
          {(analise.destaques ?? []).map((item, indice) => (
            <li key={indice} className='flex items-start gap-2 text-body-2-regular text-text-secondary'>
              <InfoCircleLinear size={14} className='mt-0.5 shrink-0 text-foreground-icon-tertiary' aria-hidden />
              <span className='min-w-0'><TextoDestaqueCripto d={item} /></span>
            </li>
          ))}
        </ul>
      ) : null}

      {analise.alertas.length ? (
        <ul className='mt-3 space-y-1.5 border-t border-separator-border pt-3'>
          {analise.alertas.map((alerta) => (
            <li key={alerta} className='flex items-start gap-2 text-caption-1-regular text-text-secondary'>
              <InfoCircleLinear size={14} className='mt-0.5 shrink-0 text-state-warning-text' aria-hidden />
              {alerta}
            </li>
          ))}
        </ul>
      ) : null}

      <p className='mt-3 text-caption-1-regular text-text-tertiary'>
        Gerado em {fmtDiaMesHora(analise.geradoEm)}
      </p>
    </Surface>
  );
}
