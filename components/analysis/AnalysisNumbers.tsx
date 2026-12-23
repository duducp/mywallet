'use client';

import { cx } from '@/utils/cx';
import { RISK_STYLE, HEALTH_STYLE, RISK_LABEL, HEALTH_LABEL, type MarketAnalysis } from '@/lib/analysis';
import { Surface } from '@/components/ui/surface';
import { MaskedValue } from '@/components/ui/masked-value';
import { Delta, Money } from '@/components/ui/money';
import { Badge } from '@/components/ui/badge';

const LABEL = 'text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary';

/** Faixa de números do topo: cripto hoje, não realizado, risco e dinheiro do mês. */
export function AnalysisNumbers({ analysis }: { analysis: MarketAnalysis }) {
  const summary = analysis.ativos.reduce(
    (total, asset) => {
      total.value += asset.valorAtual ?? 0;
      total.profit += asset.lucro ?? 0;
      total.cost += asset.precoMedio * asset.saldo;
      return total;
    },
    { value: 0, profit: 0, cost: 0 },
  );
  const profitPct = summary.cost > 0 ? (summary.profit / summary.cost) * 100 : null;

  return (
    <Surface className='grid grid-cols-2 gap-4 p-4 lg:grid-cols-4'>
      <div>
        <p className={LABEL}>Cripto hoje</p>
        <p className='mt-1 text-title-3-semibold tabular-nums text-text-primary'>
          <MaskedValue kind='brl' value={summary.value} />
        </p>
      </div>
      <div>
        <p className={LABEL}>Não realizado</p>
        <p className='mt-1 flex flex-wrap items-baseline gap-x-2 text-title-3-semibold tabular-nums text-text-primary'>
          <Money value={summary.profit} />
          <Delta value={profitPct} className='text-caption-1-semibold' />
        </p>
      </div>
      <div>
        <p className={LABEL}>Risco</p>
        <p className='mt-1'>
          <Badge className={cx('py-1', RISK_STYLE[analysis.risco])}>{RISK_LABEL[analysis.risco]}</Badge>
        </p>
      </div>
      <div>
        <p className={LABEL}>Dinheiro no mês</p>
        {analysis.dinheiro ? (
          <p className='mt-1 flex flex-wrap items-baseline gap-x-2 text-title-3-semibold tabular-nums text-text-primary'>
            <Money value={analysis.dinheiro.mes.saldo} />
            <Badge compact className={HEALTH_STYLE[analysis.dinheiro.saude]}>
              {HEALTH_LABEL[analysis.dinheiro.saude]}
            </Badge>
          </p>
        ) : (
          <p className='mt-1 text-body-2-regular text-text-tertiary'>Sem dados</p>
        )}
      </div>
    </Surface>
  );
}
