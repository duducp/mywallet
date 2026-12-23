'use client';

import { ArrowRightLinear, MagicStickLinear } from 'solar-icon-set';
import {
  SUGGESTION_STYLE,
  SUGGESTION_LABEL,
  trendLabel,
  type AssetAnalysis,
} from '@/lib/analysis';
import { useValues } from '@/lib/privacy';
import { fmtDayMonthTime } from '@/lib/format';
import { Button } from '@/components/base/buttons/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { AccentIcon } from '@/components/ui/accent-icon';

function rsiLabel(rsi: number | null) {
  if (rsi == null) return null;
  const n = Math.round(rsi);
  if (n <= 30) return `RSI ${n} · sobrevendido`;
  if (n >= 70) return `RSI ${n} · sobrecomprado`;
  return `RSI ${n}`;
}

export function AssetTip({ asset, generatedAt, loading, onOpen }: {
  asset: AssetAnalysis | null;
  generatedAt: string | null;
  loading: boolean;
  onOpen: () => void;
}) {
  const v = useValues();

  if (loading) {
    return (
      <div className='space-y-3' aria-busy>
        <Skeleton className='h-4 w-40' />
        <Skeleton className='h-16 w-full rounded-2xl' />
        <Skeleton className='h-4 w-2/3' />
      </div>
    );
  }

  if (!asset) {
    return (
      <>
        <div className='flex items-start gap-3'>
          <AccentIcon dimension={10}>
            <MagicStickLinear size={18} />
          </AccentIcon>
          <div className='min-w-0'>
            <p className='text-body-medium text-text-primary'>Dicas do assistente</p>
            <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
              {generatedAt
                ? 'A última análise ainda não tem uma dica para este ativo.'
                : 'Gere uma análise para receber dicas dos seus ativos.'}
            </p>
          </div>
        </div>
        <Button variant='secondary' size='small' className='mt-4' leadingIcon={MagicStickLinear} onClick={onOpen}>
          Abrir análises
        </Button>
      </>
    );
  }

  const outdated = generatedAt ? Date.now() - new Date(generatedAt).getTime() > 6 * 3600000 : false;

  return (
    <>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-3'>
          <AccentIcon dimension={10}>
            <MagicStickLinear size={18} />
          </AccentIcon>
          <div className='min-w-0'>
            <p className='text-body-medium text-text-primary'>Dicas do assistente</p>
            <p className='truncate text-caption-1-regular text-text-tertiary'>
              {generatedAt
                ? `Análise de ${fmtDayMonthTime(generatedAt)}${outdated ? ' · pode estar desatualizada' : ''}`
                : 'Última análise salva'}
            </p>
          </div>
        </div>
        <Button variant='ghost' size='small' onClick={onOpen} className='shrink-0'>
          {outdated ? 'Atualizar' : 'Ver análise'}
        </Button>
      </div>

      <div className='mt-4 rounded-2xl border border-border-button-default bg-background-primary-default p-4'>
        <div className='flex flex-wrap items-center gap-2'>
          <Badge className={SUGGESTION_STYLE[asset.sugestao]}>
            {SUGGESTION_LABEL[asset.sugestao]}
          </Badge>
          <span className='text-body-medium text-text-primary'>{asset.simbolo}</span>
          {asset.precoAtual != null ? (
            <span className='ms-auto text-body-2-medium tabular-nums text-text-primary'>
              {v.marketBrl(asset.precoAtual)}
            </span>
          ) : null}
        </div>

        <p className='mt-2 text-body-2-regular text-text-secondary'>
          {asset.motivo || trendLabel(asset.tendencia)}
        </p>

        <div className='mt-2.5 flex flex-wrap gap-1.5'>
          <span className='rounded-full bg-background-tertiary-default px-2.5 py-0.5 text-caption-1-regular text-text-secondary'>
            {trendLabel(asset.tendencia)}
          </span>
          {rsiLabel(asset.rsi14) ? (
            <span className='rounded-full bg-background-tertiary-default px-2.5 py-0.5 text-caption-1-regular text-text-secondary'>
              {rsiLabel(asset.rsi14)}
            </span>
          ) : null}
          {asset.variacao7d != null ? (
            <span className='rounded-full bg-background-tertiary-default px-2.5 py-0.5 text-caption-1-regular text-text-secondary'>
              7d {v.marketPct(asset.variacao7d)}
            </span>
          ) : null}
          <span className='rounded-full bg-background-tertiary-default px-2.5 py-0.5 text-caption-1-regular text-text-secondary'>
            {Math.round(asset.confianca)}% de confiança
          </span>
        </div>
      </div>

      <div className='mt-3 flex items-center justify-between gap-3 border-t border-separator-border pt-2.5'>
        <p className='text-caption-1-regular text-text-tertiary'>
          Sugestões geradas por IA. Não é recomendação de investimento.
        </p>
        <button
          type='button'
          onClick={onOpen}
          className='inline-flex shrink-0 items-center gap-1 text-caption-1-medium text-text-tertiary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
        >
          Análise completa
          <ArrowRightLinear size={14} aria-hidden />
        </button>
      </div>
    </>
  );
}
