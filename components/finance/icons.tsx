import type { ComponentType } from 'react';
import { isCaixinha, isCryptoMove, type FinancialEntry } from '@/lib/finance';
import { entryTone } from '@/lib/money-entry';
import { cx } from '@/utils/cx';
import {
  Safe2Linear,
  ArrowRightDownLinear,
  ArrowRightUpLinear,
  BagLinear,
  BillListLinear,
  BookLinear,
  BusLinear,
  CaseLinear,
  ChartLinear,
  CupHotLinear,
  DocumentTextLinear,
  GamepadLinear,
  GiftLinear,
  HealthLinear,
  HomeLinear,
  RefreshCircleLinear,
  TagLinear,
  TransferHorizontalLinear,
  WalletLinear,
  WalletMoneyLinear,
} from 'solar-icon-set';
import type { EntryKind, EntryType } from '@/lib/finance';

export type FinanceIcon = ComponentType<{
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

// Mesmos códigos de `lib/finance.ts`, cada um com um ícone linear próprio para
// os chips e o resumo. Código desconhecido cai no ícone genérico.
const CATEGORY_ICONS: Record<EntryType, Record<string, FinanceIcon>> = {
  income: {
    salary: WalletMoneyLinear,
    freelance: CaseLinear,
    investment: ChartLinear,
    gift: GiftLinear,
    refund: RefreshCircleLinear,
    savings: Safe2Linear,
    other: TagLinear,
  },
  expense: {
    housing: HomeLinear,
    food: CupHotLinear,
    transport: BusLinear,
    health: HealthLinear,
    education: BookLinear,
    leisure: GamepadLinear,
    shopping: BagLinear,
    bills: BillListLinear,
    taxes: DocumentTextLinear,
    transfer: TransferHorizontalLinear,
    savings: Safe2Linear,
    other: TagLinear,
  },
};

export function categoryIcon(type: EntryType, value: string): FinanceIcon {
  return CATEGORY_ICONS[type][value] ?? TagLinear;
}

/** Entrada sobe (verde), saída desce (vermelho) e transferência é neutra. */
export function entryTypeIcon(type: EntryKind): FinanceIcon {
  if (type === 'transfer') return TransferHorizontalLinear;
  return type === 'income' ? ArrowRightUpLinear : ArrowRightDownLinear;
}

/** Ícone da movimentação em círculo, com a caixinha no cofre e a cripto na carteira. */
export function EntryIcon({ entry }: { entry: Pick<FinancialEntry, 'type' | 'category'> }) {
  const IconComponent = isCaixinha(entry) ? Safe2Linear : isCryptoMove(entry) ? WalletLinear : entryTypeIcon(entry.type);
  return (
    <span
      className={cx('grid size-9 shrink-0 place-items-center rounded-full bg-background-tertiary-default', entryTone(entry))}
      aria-hidden
    >
      <IconComponent size={18} />
    </span>
  );
}
