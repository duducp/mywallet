'use client';

import type { ReactNode } from 'react';
import { CloseCircleLinear } from 'solar-icon-set';
import { ComTooltip } from '@/components/ui/icone-botao';

/** Chip de filtro ativo, com o botão de remover — igual na Cripto e no Dinheiro. */
export function ChipFiltro({ children, onLimpar }: { children: ReactNode; onLimpar: () => void }) {
  return (
    <span className='inline-flex items-center gap-1 rounded-full border border-border-button-default bg-background-secondary-default pe-1 ps-2.5 py-1 text-caption-1-medium text-text-secondary'>
      {children}
      <ComTooltip rotulo='Remover filtro'>
        <button type='button' onClick={onLimpar} aria-label='Remover filtro' className='grid size-4 place-items-center rounded-full hover:bg-background-tertiary-hover'>
          <CloseCircleLinear size={12} />
        </button>
      </ComTooltip>
    </span>
  );
}
