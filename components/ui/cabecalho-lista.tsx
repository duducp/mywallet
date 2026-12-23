'use client';

import type { ReactNode } from 'react';
import { AddCircleLinear, FilterLinear } from 'solar-icon-set';
import { Button } from '@/components/base/buttons/button';
import { EmptyState } from '@/components/ui/empty-state';
import { IconeBotao } from '@/components/ui/icone-botao';

/** Título de uma seção de lista, com a contagem e as ações à direita. */
export function CabecalhoLista({ titulo, contagem, acoes }: { titulo: string; contagem: string; acoes?: ReactNode }) {
  return (
    <div className='mb-3 flex items-center justify-between gap-3'>
      <div className='min-w-0'>
        <h2 className='text-title-3-semibold text-text-primary'>{titulo}</h2>
        <p className='text-caption-1-regular text-text-tertiary'>{contagem}</p>
      </div>
      {acoes ? <div className='flex shrink-0 items-center gap-2'>{acoes}</div> : null}
    </div>
  );
}

/** “3 lançamentos”, “1 movimentação”. */
export const contar = (n: number, singular: string, plural: string) => `${n} ${n === 1 ? singular : plural}`;

/** Abre o diálogo de filtros; mostra quantos estão ativos. */
export function BotaoFiltros({ ativos, onClick }: { ativos: number; onClick: () => void }) {
  return (
    <Button variant='secondary' size='small' leadingIcon={FilterLinear} onClick={onClick} className='rounded-full'>
      Filtros{ativos > 0 ? ` (${ativos})` : ''}
    </Button>
  );
}

/** “Nova”: ícone no mobile, botão com texto a partir do sm. */
export function BotaoNova({ rotulo, onClick }: { rotulo: string; onClick: () => void }) {
  return (
    <>
      <IconeBotao icone={AddCircleLinear} rotulo={rotulo} onClick={onClick} className='sm:hidden' />
      <Button size='small' leadingIcon={AddCircleLinear} className='rounded-full max-sm:hidden' onClick={onClick}>
        Nova
      </Button>
    </>
  );
}

/** Lista vazia por causa dos filtros, com o atalho para limpá-los. */
export function VazioFiltros({ descricao, onLimpar }: { descricao: string; onLimpar: () => void }) {
  return (
    <EmptyState icone={FilterLinear} titulo='Nada com esses filtros' descricao={descricao}>
      <Button variant='secondary' onClick={onLimpar}>Limpar filtros</Button>
    </EmptyState>
  );
}

/** Linha de chips dos filtros ativos, com “Limpar tudo” opcional. */
export function FiltrosAtivos({ children, onLimparTudo }: { children: ReactNode; onLimparTudo?: () => void }) {
  return (
    <div className='mb-3 flex flex-wrap items-center gap-1.5'>
      {children}
      {onLimparTudo ? (
        <button type='button' onClick={onLimparTudo} className='px-2 text-caption-1-medium text-text-tertiary underline-offset-2 hover:underline'>
          Limpar tudo
        </button>
      ) : null}
    </div>
  );
}
