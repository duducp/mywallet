'use client';

import { WalletLinear } from 'solar-icon-set';
import { Delta, Money } from '@/components/ui/money';
import { HomeSummaryCard, HomeSummaryMetrics, HomeSummaryEmpty } from '@/components/home/home-summary-card';

// Espelho do card de Dinheiro: valor de mercado, investido e resultado não
// realizado, com o atalho para a Carteira.
export function CryptoOverview({ assets, current, invested, unrealized, pct }: {
  assets: number;
  current: number;
  invested: number;
  unrealized: number;
  pct: number | null;
}) {
  return (
    <HomeSummaryCard
      icon={WalletLinear}
      title='Cripto'
      subtitle={`${assets} ${assets === 1 ? 'ativo' : 'ativos'}`}
      destination='/wallet?tab=crypto'
    >
      {assets === 0 ? (
        <HomeSummaryEmpty text='Nenhum ativo na carteira.' label='Novo lançamento' next='/new?tab=crypto' />
      ) : (
        <HomeSummaryMetrics
          label='Valor de mercado'
          main={<Money value={current} />}
          metrics={[
            { label: 'Investido', value: <Money value={invested} tone='neutro' className='text-body-2-medium' /> },
            {
              label: 'Resultado não realizado',
              value: (
                <>
                  <Money value={unrealized} className='text-body-2-medium' />
                  <Delta value={pct} className='text-caption-1-semibold' />
                </>
              ),
            },
          ]}
        />
      )}
    </HomeSummaryCard>
  );
}
