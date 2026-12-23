'use client';

import { RefreshLinear } from 'solar-icon-set';
import { Button } from '@/components/base/buttons/button';
import { EmptyState } from '@/components/ui/empty-state';

/** Erro ao carregar os dados da carteira (sem dados em cache para exibir). */
export function WalletLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState
      icon={RefreshLinear}
      title='Não consegui carregar sua carteira'
      description='Verifique sua conexão e tente de novo.'
    >
      <Button onClick={onRetry} leadingIcon={RefreshLinear}>Tentar de novo</Button>
    </EmptyState>
  );
}
