'use client';

import { RefreshLinear } from 'solar-icon-set';
import { Button } from '@/components/base/buttons/button';
import { EmptyState } from '@/components/ui/empty-state';

/** Erro ao carregar os dados da carteira (sem dados em cache para exibir). */
export function ErroCargaCarteira({ onTentar }: { onTentar: () => void }) {
  return (
    <EmptyState
      icone={RefreshLinear}
      titulo='Não consegui carregar sua carteira'
      descricao='Verifique sua conexão e tente de novo.'
    >
      <Button onClick={onTentar} leadingIcon={RefreshLinear}>Tentar de novo</Button>
    </EmptyState>
  );
}
