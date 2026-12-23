'use client';

import { RISK_STYLE, RISK_LABEL, type MarketAnalysis } from '@/lib/analysis';
import { fmtDayMonthTime } from '@/lib/format';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { cx } from '@/utils/cx';

export function AnalysisDialog({ isOpen, analysis, onClose, onViewAnalysis }: {
  isOpen: boolean;
  analysis: MarketAnalysis | null;
  onClose: () => void;
  onViewAnalysis: () => void;
}) {
  return (
    <Dialog isOpen={isOpen && !!analysis} onClose={onClose} title='Análise atualizada' className='max-w-lg'>
      {analysis ? (
        <div className='mt-3'>
          <p className='text-caption-1-regular text-text-tertiary'>
            Gerada em {fmtDayMonthTime(analysis.geradoEm)}
          </p>

          <div className='mt-3 flex flex-wrap items-center gap-2'>
            <span className={cx('rounded-full px-2.5 py-1 text-caption-1-semibold', RISK_STYLE[analysis.risco])}>
              {RISK_LABEL[analysis.risco]}
            </span>
            <span className='text-caption-1-regular text-text-tertiary'>
              {analysis.ativos.length} ativo(s) analisado(s)
            </span>
          </div>

          <p className='mt-3 text-body-2-regular text-text-secondary'>{analysis.resumo}</p>

          {analysis.alertas.length ? (
            <ul className='mt-3 space-y-1.5'>
              {analysis.alertas.slice(0, 3).map((alert, i) => (
                <li key={i} className='flex gap-2 text-caption-1-regular text-text-tertiary'>
                  <span className='mt-1.5 size-1.5 shrink-0 rounded-full bg-accent-500' />
                  <span>{alert}</span>
                </li>
              ))}
            </ul>
          ) : null}

          <p className='mt-3 text-caption-1-regular text-text-tertiary'>{analysis.aviso}</p>

          <div className='mt-4 flex gap-2'>
            <Button variant='secondary' className='flex-1' onClick={onClose}>Entendi</Button>
            <Button className='flex-1' onClick={onViewAnalysis}>Ver análise</Button>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}
