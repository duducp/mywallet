'use client';

import { AltArrowDownLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { useValues } from '@/lib/privacy';
import { SUGGESTION_STYLE, TREND_STYLE, SUGGESTION_LABEL, trendLabel, type AssetAnalysis } from '@/lib/analysis';
import { Surface } from '@/components/ui/surface';
import { MaskedValue } from '@/components/ui/masked-value';
import { changeTone } from '@/components/ui/money';
import CryptoIcon from '@/components/ui/CryptoIcon';

function Pct({ value, user = false }: { value: number | null; user?: boolean }) {
  const v = useValues();
  if (value == null) return <span className='text-text-tertiary'>—</span>;
  const color = user && v.hidden ? 'text-text-primary' : changeTone(value, 'text-text-tertiary');
  return (
    <span className={cx('tabular-nums', color)}>
      {user ? <MaskedValue kind='pct' value={value} /> : v.marketPct(value)}
    </span>
  );
}

/** Card de um ativo na análise: métricas, sugestão e cenários recolhíveis. */
export function AssetCard({ a }: { a: AssetAnalysis }) {
  const v = useValues();
  return (
    <Surface className='p-4'>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <CryptoIcon symbol={a.simbolo} />
          <div className='min-w-0'>
            <p className='truncate text-body-medium text-text-primary'>{a.nome}</p>
            <p className='truncate text-caption-1-regular text-text-tertiary'>{a.simbolo} · {a.plataforma}</p>
          </div>
        </div>
        <div className='flex shrink-0 flex-col items-end gap-1'>
          <span className={cx('rounded-full px-2.5 py-1 text-caption-1-semibold', SUGGESTION_STYLE[a.sugestao])}>
            {SUGGESTION_LABEL[a.sugestao]}
          </span>
          <span className={cx('text-caption-1-semibold', TREND_STYLE[a.tendencia])}>
            {trendLabel(a.tendencia)}
          </span>
        </div>
      </div>

      <div className='mt-3 grid grid-cols-3 gap-x-3 gap-y-2 border-y border-separator-border py-3 text-caption-1-regular'>
        <div>
          <p className='text-text-tertiary'>Sua posição</p>
          <p className='text-body-2-medium tabular-nums text-text-primary'><MaskedValue kind='qtd' value={a.saldo} /> {a.simbolo}</p>
        </div>
        <div>
          <p className='text-text-tertiary'>Valor atual</p>
          <p className='text-body-2-medium tabular-nums text-text-primary'><MaskedValue kind='brl' value={a.valorAtual} /></p>
        </div>
        <div className='text-right'>
          <p className='text-text-tertiary'>Resultado</p>
          <p className='text-body-2-medium tabular-nums'><Pct value={a.lucroPct} user /></p>
        </div>
      </div>

      <div className='mt-3 grid grid-cols-3 gap-x-3 gap-y-2 text-caption-1-regular'>
        <div><p className='text-text-tertiary'>Preço atual</p><p className='text-body-2-medium tabular-nums text-text-primary'>{v.marketBrl(a.precoAtual)}</p></div>
        <div><p className='text-text-tertiary'>Preço médio</p><p className='text-body-2-medium tabular-nums text-text-primary'><MaskedValue kind='brl' value={a.precoMedio} /></p></div>
        <div><p className='text-text-tertiary'>Peso</p><p className='text-body-2-medium tabular-nums text-text-primary'><MaskedValue kind='pct' value={a.peso} sign={false} decimals={1} /></p></div>
        <div><p className='text-text-tertiary'>7 dias</p><p className='text-body-2-medium'><Pct value={a.variacao7d} /></p></div>
        <div><p className='text-text-tertiary'>30 dias</p><p className='text-body-2-medium'><Pct value={a.variacao30d} /></p></div>
        <div><p className='text-text-tertiary'>RSI (14)</p><p className='text-body-2-medium tabular-nums text-text-primary'>{a.rsi14 != null ? a.rsi14.toFixed(0) : '—'}</p></div>
      </div>

      <details className='group mt-3 border-t border-separator-border pt-3'>
        <summary className='flex cursor-pointer list-none items-center justify-between gap-2 text-caption-1-semibold text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'>
          <span>Cenários e leitura</span>
          <span className='flex items-center gap-2 text-text-tertiary'>
            <span className='text-caption-1-regular'>{a.confianca}% de confiança</span>
            <AltArrowDownLinear size={14} className='transition-transform group-open:rotate-180' aria-hidden />
          </span>
        </summary>

        <div className='mt-3 flex flex-col gap-2'>
          <div className='grid grid-cols-2 gap-2'>
            <div className='rounded-xl border border-border-button-default bg-background-primary-default p-2.5'>
              <p className='text-caption-1-regular text-text-tertiary'>Suporte</p>
              <p className='text-body-2-medium tabular-nums text-text-primary'>{a.suporte != null ? v.marketBrl(a.suporte) : '—'}</p>
            </div>
            <div className='rounded-xl border border-border-button-default bg-background-primary-default p-2.5'>
              <p className='text-caption-1-regular text-text-tertiary'>Resistência</p>
              <p className='text-body-2-medium tabular-nums text-text-primary'>{a.resistencia != null ? v.marketBrl(a.resistencia) : '—'}</p>
            </div>
          </div>

          <div className='grid gap-2 sm:grid-cols-2'>
            <div className='rounded-xl border border-border-button-default bg-background-primary-default p-2.5'>
              <p className='text-caption-1-semibold text-state-success-text'>Cenário positivo</p>
              <p className='mt-1 text-caption-1-regular text-text-secondary'>{a.cenario_positivo}</p>
            </div>
            <div className='rounded-xl border border-border-button-default bg-background-primary-default p-2.5'>
              <p className='text-caption-1-semibold text-text-error-primary'>Cenário de risco</p>
              <p className='mt-1 text-caption-1-regular text-text-secondary'>{a.cenario_negativo}</p>
            </div>
          </div>

          <div>
            <p className='text-caption-1-regular text-text-tertiary'>Leitura</p>
            <p className='mt-0.5 text-caption-1-regular text-text-secondary'>{a.motivo}</p>
          </div>

          <div className='h-1.5 overflow-hidden rounded-full bg-background-tertiary-default'>
            <div className='h-full rounded-full bg-accent-600' style={{ width: `${Math.max(4, Math.min(100, a.confianca))}%` }} />
          </div>
        </div>
      </details>
    </Surface>
  );
}
