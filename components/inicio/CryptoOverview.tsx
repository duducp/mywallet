'use client';

import { useRouter } from 'next/navigation';
import { AddCircleLinear, ArrowRightLinear, WalletLinear } from 'solar-icon-set';
import { comRetorno } from '@/lib/retorno';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { Delta, Money } from '@/components/ui/money';

// Espelho do card de Dinheiro: valor de mercado, investido e resultado não
// realizado, com o atalho para a Carteira.
export function CryptoOverview({ ativos, atual, investido, naoReal, pct }: {
  ativos: number;
  atual: number;
  investido: number;
  naoReal: number;
  pct: number | null;
}) {
  const router = useRouter();
  const vazio = ativos === 0;

  return (
    <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5 lg:p-5'>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span
            className='grid size-8 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
            aria-hidden
          >
            <WalletLinear size={16} />
          </span>
          <div className='min-w-0'>
            <p className='truncate text-caption-1-medium uppercase tracking-[0.08em] text-text-tertiary'>Cripto</p>
            <p className='truncate text-caption-1-regular text-text-tertiary'>
              {ativos} {ativos === 1 ? 'ativo' : 'ativos'}
            </p>
          </div>
        </div>
        <Button
          variant='primary'
          size='small'
          trailingIcon={ArrowRightLinear}
          onClick={() => router.push('/carteira?aba=cripto')}
          className='shrink-0 rounded-full'
        >
          Ver carteira
        </Button>
      </div>

      {vazio ? (
        <>
          <p className='mt-4 text-body-2-regular text-text-secondary'>Nenhum ativo na carteira.</p>
          <Button
            variant='secondary'
            size='small'
            leadingIcon={AddCircleLinear}
            onClick={() => router.push(comRetorno('/nova?aba=cripto', '/'))}
            className='mt-3'
          >
            Novo lançamento
          </Button>
        </>
      ) : (
        <div className='mt-4 border-t border-separator-border pt-4'>
          <p className='text-caption-1-regular text-text-tertiary'>Valor de mercado</p>
          <p className='mt-1 text-title-2-semibold'>
            <Money valor={atual} />
          </p>
          <div className='mt-3 grid grid-cols-2 gap-4'>
            <div>
              <p className='text-caption-1-regular text-text-tertiary'>Investido</p>
              <p className='mt-1'>
                <Money valor={investido} tom='neutro' className='text-body-2-medium' />
              </p>
            </div>
            <div>
              <p className='text-caption-1-regular text-text-tertiary'>Resultado não realizado</p>
              <p className='mt-1 flex flex-wrap items-center gap-x-2 gap-y-1'>
                <Money valor={naoReal} className='text-body-2-medium' />
                <Delta valor={pct} className='text-caption-1-semibold' />
              </p>
            </div>
          </div>
        </div>
      )}
    </Surface>
  );
}
