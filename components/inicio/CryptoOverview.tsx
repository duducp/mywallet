'use client';

import { WalletLinear } from 'solar-icon-set';
import { Delta, Money } from '@/components/ui/money';
import { CartaoResumoHome, MetricasResumoHome, VazioResumoHome } from '@/components/inicio/cartao-resumo-home';

// Espelho do card de Dinheiro: valor de mercado, investido e resultado não
// realizado, com o atalho para a Carteira.
export function CryptoOverview({ ativos, atual, investido, naoReal, pct }: {
  ativos: number;
  atual: number;
  investido: number;
  naoReal: number;
  pct: number | null;
}) {
  return (
    <CartaoResumoHome
      icone={WalletLinear}
      titulo='Cripto'
      subtitulo={`${ativos} ${ativos === 1 ? 'ativo' : 'ativos'}`}
      destino='/carteira?aba=cripto'
    >
      {ativos === 0 ? (
        <VazioResumoHome texto='Nenhum ativo na carteira.' rotulo='Novo lançamento' novo='/nova?aba=cripto' />
      ) : (
        <MetricasResumoHome
          rotulo='Valor de mercado'
          principal={<Money valor={atual} />}
          metricas={[
            { rotulo: 'Investido', valor: <Money valor={investido} tom='neutro' className='text-body-2-medium' /> },
            {
              rotulo: 'Resultado não realizado',
              valor: (
                <>
                  <Money valor={naoReal} className='text-body-2-medium' />
                  <Delta valor={pct} className='text-caption-1-semibold' />
                </>
              ),
            },
          ]}
        />
      )}
    </CartaoResumoHome>
  );
}
