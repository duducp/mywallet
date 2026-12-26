import { isCaixinha, isCryptoMove, isInternalMove, type EntryKind, type FinancialEntry } from '@/lib/finance';

// Rótulo, estilo e valor exibido de uma movimentação. Compartilhado pela
// tabela, card, detalhe e diálogo de apagar para não divergir entre telas
// (espelha lib/transaction.ts do cripto).

type MoneyEntry = Pick<FinancialEntry, 'type' | 'category'>;

const LABEL: Record<EntryKind, string> = {
  income: 'Entrada',
  expense: 'Saída',
  transfer: 'Transferência',
};

const STYLE: Record<EntryKind, string> = {
  income: 'bg-state-success-base text-state-success-text',
  expense: 'bg-background-tertiary-error text-text-error-primary',
  transfer: 'bg-background-tertiary-default text-text-secondary',
};

/** Transferência, caixinha e cripto só mudam o dinheiro de lugar: ficam neutras. */
export const isNeutralEntry = (e: MoneyEntry) => e.type === 'transfer' || isInternalMove(e);

export const entryLabel = (e: MoneyEntry) =>
  isCaixinha(e) ? 'Caixinha' : isCryptoMove(e) ? 'Cripto' : LABEL[e.type];

export const entryBadge = (e: MoneyEntry) => (isNeutralEntry(e) ? STYLE.transfer : STYLE[e.type]);

/** Cor do ícone: verde entra, vermelho sai, neutro só muda de lugar. */
export const entryTone = (e: MoneyEntry) =>
  isNeutralEntry(e) ? 'text-text-secondary' : e.type === 'income' ? 'text-state-success-text' : 'text-text-error-primary';

/** Valor com sinal (saída negativa) e o tom do `Money`. */
export function entryAmount(e: MoneyEntry & Pick<FinancialEntry, 'amount'>) {
  const isNeutral = isNeutralEntry(e);
  return {
    value: e.type === 'expense' && !isNeutral ? -e.amount : e.amount,
    tone: isNeutral ? ('neutro' as const) : ('auto' as const),
  };
}

/** Origem e destino em transferências; a conta única nas entradas/saídas. */
export function accountText(entry: Pick<FinancialEntry, 'type' | 'account' | 'account_to'>): string {
  if (entry.type === 'transfer') {
    if (!entry.account && !entry.account_to) return '-';
    return `${entry.account ?? '-'} → ${entry.account_to ?? '-'}`;
  }
  return entry.account || '-';
}
