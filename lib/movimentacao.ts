import { isCaixinha, type EntryKind, type FinancialEntry } from '@/lib/finance';

// Rótulo, estilo e valor exibido de uma movimentação. Compartilhado pela
// tabela, card, detalhe e diálogo de apagar para não divergir entre telas
// (espelha lib/lancamento.ts do cripto).

type Movimentacao = Pick<FinancialEntry, 'type' | 'category'>;

const ROTULO: Record<EntryKind, string> = {
  income: 'Entrada',
  expense: 'Saída',
  transfer: 'Transferência',
};

const ESTILO: Record<EntryKind, string> = {
  income: 'bg-state-success-base text-state-success-text',
  expense: 'bg-background-tertiary-error text-text-error-primary',
  transfer: 'bg-background-tertiary-default text-text-secondary',
};

/** Transferência e caixinha só mudam o dinheiro de lugar: ficam neutras. */
export const movimentacaoNeutra = (e: Movimentacao) => e.type === 'transfer' || isCaixinha(e);

export const rotuloMovimentacao = (e: Movimentacao) => (isCaixinha(e) ? 'Caixinha' : ROTULO[e.type]);

export const badgeMovimentacao = (e: Movimentacao) => (movimentacaoNeutra(e) ? ESTILO.transfer : ESTILO[e.type]);

/** Cor do ícone: verde entra, vermelho sai, neutro só muda de lugar. */
export const tomMovimentacao = (e: Movimentacao) =>
  movimentacaoNeutra(e) ? 'text-text-secondary' : e.type === 'income' ? 'text-state-success-text' : 'text-text-error-primary';

/** Valor com sinal (saída negativa) e o tom do `Money`. */
export function valorMovimentacao(e: Movimentacao & Pick<FinancialEntry, 'amount'>) {
  const neutra = movimentacaoNeutra(e);
  return {
    valor: e.type === 'expense' && !neutra ? -e.amount : e.amount,
    tom: neutra ? ('neutro' as const) : ('auto' as const),
  };
}

/** Origem e destino em transferências; a conta única nas entradas/saídas. */
export function contaTexto(entry: FinancialEntry): string {
  if (entry.type === 'transfer') {
    if (!entry.account && !entry.account_to) return '-';
    return `${entry.account ?? '-'} → ${entry.account_to ?? '-'}`;
  }
  return entry.account || '-';
}
