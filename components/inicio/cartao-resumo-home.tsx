'use client';

import type { ComponentType, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { AddCircleLinear, ArrowRightLinear } from 'solar-icon-set';
import { comRetorno } from '@/lib/retorno';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { CabecalhoCartao } from '@/components/ui/cabecalho-cartao';

/**
 * Casca dos cards de Cripto e Dinheiro na Home: cabeçalho com “Ver carteira”
 * e o corpo (métricas, vazio ou carregamento) por conta de quem usa.
 */
export function CartaoResumoHome({ icone, titulo, subtitulo, subtituloCapitalizado, destino, children }: {
  icone: ComponentType<{ size?: number }>;
  titulo: string;
  subtitulo: ReactNode;
  subtituloCapitalizado?: boolean;
  /** Aba da Carteira aberta pelo CTA. */
  destino: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5 lg:p-5'>
      <CabecalhoCartao
        icone={icone}
        titulo={titulo}
        subtitulo={subtitulo}
        subtituloCapitalizado={subtituloCapitalizado}
        className='items-start'
        lado={
          <Button
            variant='primary'
            size='small'
            trailingIcon={ArrowRightLinear}
            onClick={() => router.push(destino)}
            className='shrink-0 rounded-full'
          >
            Ver carteira
          </Button>
        }
      />
      {children}
    </Surface>
  );
}

/** Estado vazio do card: frase curta e o atalho para o primeiro registro. */
export function VazioResumoHome({ texto, rotulo, novo }: { texto: string; rotulo: string; novo: string }) {
  const router = useRouter();
  return (
    <>
      <p className='mt-4 text-body-2-regular text-text-secondary'>{texto}</p>
      <Button
        variant='secondary'
        size='small'
        leadingIcon={AddCircleLinear}
        onClick={() => router.push(comRetorno(novo, '/'))}
        className='mt-3'
      >
        {rotulo}
      </Button>
    </>
  );
}

/** Valor principal em destaque e duas métricas abaixo. */
export function MetricasResumoHome({ rotulo, principal, metricas }: {
  rotulo: string;
  principal: ReactNode;
  metricas: [{ rotulo: ReactNode; valor: ReactNode }, { rotulo: ReactNode; valor: ReactNode }];
}) {
  return (
    <div className='mt-4 border-t border-separator-border pt-4'>
      <p className='text-caption-1-regular text-text-tertiary'>{rotulo}</p>
      <p className='mt-1 text-title-2-semibold'>{principal}</p>
      <div className='mt-3 grid grid-cols-2 gap-4'>
        {metricas.map((m, i) => (
          <div key={i}>
            <p className='flex items-center gap-1 text-caption-1-regular text-text-tertiary'>{m.rotulo}</p>
            <div className='mt-1 flex flex-wrap items-center gap-x-2 gap-y-1'>{m.valor}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
