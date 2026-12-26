'use client';

import type { ReactNode } from 'react';
import { AddCircleLinear, FilterLinear, MagniferLinear } from 'solar-icon-set';
import { Button } from '@/components/base/buttons/button';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';

/** Título de uma seção de lista, com a contagem e as ações à direita. */
export function ListHeader({ title, count, actions }: { title: string; count: string; actions?: ReactNode }) {
  return (
    <div className='mb-3 flex items-center justify-between gap-3'>
      <div className='min-w-0'>
        <h2 className='text-title-3-semibold text-text-primary'>{title}</h2>
        <p className='text-caption-1-regular text-text-tertiary'>{count}</p>
      </div>
      {actions ? <div className='flex shrink-0 items-center gap-2'>{actions}</div> : null}
    </div>
  );
}

/** “3 lançamentos”, “1 movimentação”. */
export const countLabel = (n: number, singular: string, plural: string) => `${n} ${n === 1 ? singular : plural}`;

/** Abre o diálogo de filtros; mostra quantos estão ativos. */
export function FiltersButton({ assets, onClick }: { assets: number; onClick: () => void }) {
  return (
    <Button variant='secondary' size='small' leadingIcon={FilterLinear} onClick={onClick} className='touch-height rounded-full'>
      Filtros{assets > 0 ? ` (${assets})` : ''}
    </Button>
  );
}

/** Abre a busca no mobile, onde o campo fica recolhido. */
export function SearchToggle({ label, open, onClick }: { label: string; open: boolean; onClick: () => void }) {
  return <IconButton icon={MagniferLinear} label={open ? 'Fechar busca' : label} pressed={open} onClick={onClick} dimension={20} className='sm:hidden' />;
}

/** “Nova”, só a partir do sm: no mobile o “+” da barra inferior já faz isso. */
export function NewButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button size='small' leadingIcon={AddCircleLinear} aria-label={label} className='rounded-full max-sm:hidden' onClick={onClick}>
      Nova
    </Button>
  );
}

/** Lista vazia por causa dos filtros, com o atalho para limpá-los. */
export function EmptyFiltered({ description, onClear }: { description: string; onClear: () => void }) {
  return (
    <EmptyState icon={FilterLinear} title='Nada com esses filtros' description={description}>
      <Button variant='secondary' onClick={onClear}>Limpar filtros</Button>
    </EmptyState>
  );
}

/** Linha de chips dos filtros ativos, com “Limpar tudo” opcional. */
export function ActiveFilters({ children, onClearAll }: { children: ReactNode; onClearAll?: () => void }) {
  return (
    <div className='mb-3 flex flex-wrap items-center gap-1.5'>
      {children}
      {onClearAll ? (
        <button type='button' onClick={onClearAll} className='px-2 text-caption-1-medium text-text-tertiary underline-offset-2 hover:underline'>
          Limpar tudo
        </button>
      ) : null}
    </div>
  );
}
