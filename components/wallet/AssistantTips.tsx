'use client';

import { AltArrowDownLinear, AltArrowRightLinear, AltArrowUpLinear, ArrowRightLinear, MagicStickLinear, WalletMoneyLinear } from 'solar-icon-set';
import {
  SUGGESTION_STYLE,
  TREND_STYLE,
  RISK_LABEL,
  HEALTH_LABEL,
  SHORT_SUGGESTION_LABEL,
  RISK_TONE,
  HEALTH_STYLE,
  trendLabel,
  type MarketAnalysis,
  type Suggestion,
} from '@/lib/analysis';
import type { Position } from '@/lib/wallet';
import { EPS } from '@/lib/wallet';
import { isToday, fmtDayMonthTime, fmtTime } from '@/lib/format';
import { Surface } from '@/components/ui/surface';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/base/buttons/button';
import CryptoIcon from '@/components/ui/CryptoIcon';
import { cx } from '@/utils/cx';
import { Badge } from '@/components/ui/badge';
import { AccentIcon } from '@/components/ui/accent-icon';

const ORDER: Record<Suggestion, number> = {
  vender_parcial: 0,
  comprar_aos_poucos: 1,
  aguardar: 2,
  manter: 3,
};

const TREND_ICONS = {
  alta: AltArrowUpLinear,
  baixa: AltArrowDownLinear,
  lateral: AltArrowRightLinear,
} as const;

function dateLabel(iso: string) {
  return isToday(iso) ? `hoje, ${fmtTime(iso)}` : fmtDayMonthTime(iso);
}

export function AssistantTips({ analysis, loading, positions, onOpen }: {
  analysis: MarketAnalysis | null;
  loading: boolean;
  positions: Position[];
  onOpen: () => void;
}) {
  const balance = new Map<string, number>();
  for (const p of positions) {
    if (p.balance <= EPS) continue;
    const s = p.symbol.toUpperCase();
    balance.set(s, (balance.get(s) ?? 0) + p.balance);
  }

  const seen = new Set<string>();
  const tips = (analysis?.ativos ?? [])
    .filter((a) => (balance.get(a.simbolo.toUpperCase()) ?? 0) > EPS)
    .sort((a, b) => ORDER[a.sugestao] - ORDER[b.sugestao] || b.confianca - a.confianca)
    .filter((a) => {
      const s = a.simbolo.toUpperCase();
      if (seen.has(s)) return false;
      seen.add(s);
      return true;
    })
    .slice(0, 3);

  const outdated = analysis ? Date.now() - new Date(analysis.geradoEm).getTime() > 6 * 3600000 : false;

  if (loading) {
    return (
      <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5' aria-busy>
        <div className='flex items-center justify-between gap-3'>
          <div className='flex items-center gap-2.5'>
            <Skeleton className='size-9 rounded-xl' />
            <div className='space-y-1.5'>
              <Skeleton className='h-4 w-36' />
              <Skeleton className='h-3 w-24' />
            </div>
          </div>
          <Skeleton className='h-8 w-24 rounded-full' />
        </div>
        <div className='mt-4 space-y-2'>
          <Skeleton className='h-7 w-full rounded-lg' />
          <Skeleton className='h-7 w-full rounded-lg' />
        </div>
      </Surface>
    );
  }

  if (!analysis) {
    return (
      <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5'>
        <div className='flex items-start gap-3'>
          <AccentIcon dimension={9}>
            <MagicStickLinear size={17} />
          </AccentIcon>
          <div className='min-w-0 flex-1'>
            <p className='text-body-medium text-text-primary'>Dicas do assistente</p>
            <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
              Receba uma leitura da carteira e sugestões para os seus ativos.
            </p>
          </div>
        </div>
        <Button variant='secondary' size='small' className='mt-3' onClick={onOpen}>
          Gerar análise
        </Button>
      </Surface>
    );
  }

  return (
    <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5 lg:p-5'>
      <div className='flex items-center justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <AccentIcon dimension={9}>
            <MagicStickLinear size={17} />
          </AccentIcon>
          <div className='min-w-0'>
            <p className='truncate text-body-medium text-text-primary'>Dicas do assistente</p>
            <p className='truncate text-caption-1-regular text-text-tertiary'>
              <span className={cx('font-medium', RISK_TONE[analysis.risco])}>{RISK_LABEL[analysis.risco]}</span>
              {' · '}
              {dateLabel(analysis.geradoEm)}
              {outdated ? ' · desatualizada' : ''}
            </p>
          </div>
        </div>
        <Button
          variant='secondary'
          size='small'
          trailingIcon={ArrowRightLinear}
          onClick={onOpen}
          className='shrink-0 rounded-full'
        >
          {outdated ? 'Atualizar' : 'Ver análise'}
        </Button>
      </div>

      {tips.length || !analysis.dinheiro ? (
        <div className='mt-3 border-t border-separator-border pt-1'>
          {tips.length ? (
            <ul className='divide-y divide-separator-border'>
              {tips.map((a) => {
                const TrendIcon = TREND_ICONS[a.tendencia];
                return (
                  <li key={a.simbolo} className='flex items-center gap-2.5 py-2.5'>
                    <Badge compact className={SUGGESTION_STYLE[a.sugestao]}>
                      {SHORT_SUGGESTION_LABEL[a.sugestao]}
                    </Badge>
                    <CryptoIcon symbol={a.simbolo} dimension={18} />
                    <span className='min-w-0 truncate text-body-2-semibold text-text-primary'>{a.simbolo}</span>
                    <span className='ms-auto flex shrink-0 items-center gap-1.5'>
                      <span
                        role='img'
                        aria-label={trendLabel(a.tendencia)}
                        title={trendLabel(a.tendencia)}
                        className={cx('grid place-items-center', TREND_STYLE[a.tendencia])}
                      >
                        <TrendIcon size={15} aria-hidden />
                      </span>
                      <span className='whitespace-nowrap text-caption-1-medium tabular-nums text-text-tertiary'>
                        {Math.round(a.confianca)}% conf.
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className='py-2 text-caption-1-regular text-text-tertiary'>
              A análise não tem sugestões para as suas posições atuais.
            </p>
          )}
        </div>
      ) : null}

      {analysis.dinheiro ? (
        <div className='mt-3 flex items-start gap-2 rounded-xl bg-background-tertiary-default px-3 py-2'>
          <WalletMoneyLinear size={15} className='mt-0.5 shrink-0 text-foreground-icon-tertiary' aria-hidden />
          <div className='min-w-0'>
            <p className='flex items-center gap-2 text-caption-1-semibold text-text-secondary'>
              Dinheiro
              <Badge compact className={HEALTH_STYLE[analysis.dinheiro.saude]}>
                {HEALTH_LABEL[analysis.dinheiro.saude]}
              </Badge>
            </p>
            <p className='mt-0.5 line-clamp-2 text-caption-1-regular text-text-tertiary'>{analysis.dinheiro.resumo}</p>
          </div>
        </div>
      ) : null}

      <p className='mt-1 text-caption-1-regular text-text-tertiary'>
        Sugestões geradas por IA. Não é recomendação de investimento.
      </p>
    </Surface>
  );
}
