import type { Transaction } from '@/lib/wallet';

// Rótulo e estilo do tipo de lançamento. Compartilhado pelas listas, detalhes e
// relacionados para não divergir entre telas.
export function kindLabel(t: string) {
  return t === 'compra' ? 'Compra' : t === 'venda' ? 'Venda' : 'Ganho';
}

export function kindBadge(t: string) {
  return t === 'compra'
    ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
    : t === 'ganho'
      ? 'bg-state-success-base text-state-success-text'
      : 'bg-background-tertiary-error text-text-error-primary';
}

type Labeled = Pick<Transaction, 'tipo' | 'transferencia_id'>;

/** Como kindLabel, mas a transferência entre plataformas não vira “Venda”/“Compra”. */
export function transactionLabel(l: Labeled) {
  if (!l.transferencia_id) return kindLabel(l.tipo);
  return l.tipo === 'venda' ? 'Enviado' : 'Recebido';
}

export const transactionBadge = (l: Labeled) =>
  l.transferencia_id ? 'bg-background-tertiary-default text-text-secondary' : kindBadge(l.tipo);
