import {
  categoriesOf, categoryLabel, isCaixinha, PIGGY_BANK_CATEGORY, type EntryKind, type FinancialEntry,
} from '@/lib/finance';
import type { FinancialEntryInput } from '@/lib/finance-data';
import { canonicalAccount } from '@/lib/brands';
import { parseMoney, toFieldValue } from '@/lib/util';
import { today } from '@/lib/format';

// Regras do formulário de dinheiro, sem React: do que foi digitado para a
// movimentação a gravar e os erros de cada campo.

export const MAX_DESCRIPTION = 120;

/** A caixinha é um modo da tela; no banco é uma saída ou entrada `savings`. */
export type EntryFormType = EntryKind | 'savings';

export type EntryDraft = {
  formType: EntryFormType;
  withdrawing: boolean;
  description: string;
  amount: string;
  category: string;
  account: string;
  accountTo: string;
  occurredOn: string;
};

export type EntryErrors = Partial<Record<'amount' | 'category' | 'account' | 'accountTo' | 'occurredOn', string>>;

export function emptyEntryDraft(params: { get: (name: string) => string | null }): EntryDraft {
  const type = params.get('type');
  return {
    formType: type === 'income' || type === 'transfer' || type === 'savings' ? type : 'expense',
    withdrawing: params.get('direction') === 'withdraw',
    description: '', amount: '', category: '', account: '', accountTo: '',
    occurredOn: today(),
  };
}

export function entryDraftOf(entry: FinancialEntry): EntryDraft {
  const piggyBank = isCaixinha(entry);
  return {
    formType: piggyBank ? 'savings' : entry.type,
    withdrawing: piggyBank && entry.type === 'income',
    description: entry.description,
    amount: toFieldValue(entry.amount),
    category: piggyBank || entry.type === 'transfer' ? '' : entry.category,
    account: entry.account ?? '',
    accountTo: entry.account_to ?? '',
    occurredOn: entry.occurred_on,
  };
}

/** Troca de tipo: só a categoria que não existe no tipo novo é descartada. */
export function withEntryType(draft: EntryDraft, formType: EntryFormType): EntryDraft {
  const keepsCategory = (formType === 'income' || formType === 'expense')
    && categoriesOf(formType).some((category) => category.value === draft.category);
  return { ...draft, formType, withdrawing: false, category: keepsCategory ? draft.category : '' };
}

/** Interpreta o rascunho; `record` fica `null` enquanto houver erro. */
export function resolveEntry(draft: EntryDraft, accounts: string[]) {
  const isTransfer = draft.formType === 'transfer';
  const piggyBank = draft.formType === 'savings';
  const type: EntryKind = draft.formType === 'savings' ? (draft.withdrawing ? 'income' : 'expense') : draft.formType;
  const amount = Number((parseMoney(draft.amount) ?? 0).toFixed(2));
  const account = canonicalAccount(draft.account, accounts);
  // A origem entra na comparação: duas grafias da mesma conta nova são uma só.
  const accountTo = canonicalAccount(draft.accountTo, account ? [...accounts, account] : accounts);
  // Transferência e caixinha usam códigos fixos; a categoria não se aplica.
  const category = isTransfer ? 'transfer' : piggyBank ? PIGGY_BANK_CATEGORY : draft.category;

  const errors: EntryErrors = {};
  if (!(amount > 0)) errors.amount = 'Informe um valor maior que zero.';
  if (!category) errors.category = 'Escolha uma categoria.';
  if (isTransfer) {
    if (!account) errors.account = 'Informe a conta de origem.';
    if (!accountTo) errors.accountTo = 'Informe a conta de destino.';
    else if (accountTo === account) errors.accountTo = 'Escolha uma conta diferente da origem.';
  } else if (piggyBank && !account) {
    errors.account = 'Informe a conta.';
  }
  if (!draft.occurredOn) errors.occurredOn = 'Informe uma data válida (dd/mm/aaaa).';

  const record: FinancialEntryInput | null = Object.keys(errors).length ? null : {
    type,
    // O banco exige descrição; em branco, vale o nome da categoria.
    description: draft.description.trim() || categoryLabel(type, category),
    amount,
    category,
    account: account || null,
    account_to: isTransfer ? accountTo : null,
    occurred_on: draft.occurredOn,
  };

  return { type, isTransfer, piggyBank, amount, account, accountTo, errors, record };
}
