'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  BillListLinear,
  CalendarLinear,
  CardLinear,
  DollarMinimalisticLinear,
  NotesLinear,
  Safe2Linear,
  TagLinear,
  TransferHorizontalLinear,
} from 'solar-icon-set';
import { PIGGY_BANK_CATEGORY, categoriesOf, categoryLabel, monthKey, type EntryKind, type EntryType } from '@/lib/finance';
import { fetchFinancialAccounts, fetchFinancialEntry, saveFinancialEntry } from '@/lib/finance-data';
import { parseNumber, toFieldValue, onlyNumbers } from '@/lib/util';
import { today, fmtDate } from '@/lib/format';
import { brandsFor, brandOptions } from '@/lib/brands';
import { returnDestination } from '@/lib/return-to';
import { useSession } from '@/lib/useSession';
import { cx } from '@/utils/cx';
import { Input } from '@/components/base/input/input';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { FilterSelect, type FilterOption } from '@/components/ui/filter-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Money } from '@/components/ui/money';
import { Stat } from '@/components/ui/stat';
import { useToast } from '@/components/ui/toast';
import { categoryIcon, entryTypeIcon } from '@/components/finance/icons';
import { FormActions, useDirtyNotice, LabeledDateField, FormLayout, SummaryLine, SectionTitle } from '@/components/ui/form-layout';

const MAX_DESCRIPTION = 120;

type FormType = EntryKind | 'savings';
type SavingsDirection = 'guardar' | 'resgatar';

// Categorias fixas: um chip selecionado, sem texto livre que possa virar vazio.
function CategoryPicker({ type, value, onChange, error }: {
  type: EntryType;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <div role='group' aria-label='Categoria' aria-describedby={error ? 'category-error' : undefined}>
      <p className='text-body-medium text-text-primary'>Categoria</p>
      <div className='mt-1.5 flex flex-wrap gap-1.5'>
        {categoriesOf(type).map((category) => {
          const active = category.value === value;
          const IconComponent = categoryIcon(type, category.value);
          return (
            <button
              key={category.value}
              type='button'
              aria-pressed={active}
              onClick={() => onChange(category.value)}
              className={cx(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-caption-1-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                active
                  ? 'border-accent-200 bg-accent-50 text-accent-700 dark:border-accent-800 dark:bg-accent-900/60 dark:text-accent-300'
                  : 'border-border-button-default text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
              )}
            >
              <IconComponent className='size-3.5' aria-hidden />
              {category.label}
            </button>
          );
        })}
      </div>
      {error ? <p id='category-error' className='mt-1.5 text-caption-1-regular text-text-error-primary'>{error}</p> : null}
    </div>
  );
}

export default function EntryForm({ id, hideHeader = false, onDirtyChange, onExit }: {
  id?: string;
  hideHeader?: boolean;
  /** Avisa o pai que há dados preenchidos (guarda de saída em /nova). */
  onDirtyChange?: (dirty: boolean) => void;
  /** Saída pedida pelo pai (com confirmação); sem ela, navega direto. */
  onExit?: () => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const ready = useSession();
  const { show } = useToast();

  const de = params.get('from');
  const backTo = returnDestination(de, '/wallet?tab=money');
  const defaultDestination = '/wallet?tab=money';

  const [formType, setFormType] = useState<FormType>(() => {
    const t = params.get('type');
    if (t === 'savings') return 'savings';
    return t === 'income' || t === 'transfer' ? t : 'expense';
  });
  const [savingsDirection, setSavingsDirection] = useState<SavingsDirection>(
    () => (params.get('direction') === 'withdraw' ? 'resgatar' : 'guardar'),
  );
  const type: EntryKind = formType === 'savings'
    ? (savingsDirection === 'guardar' ? 'expense' : 'income')
    : formType;
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [account, setAccount] = useState('');
  const [accountTo, setAccountTo] = useState('');
  const [occurredOn, setOccurredOn] = useState(today());
  const [accounts, setContas] = useState<string[]>([]);

  // Contas já usadas primeiro; depois o catálogo de bancos e fintechs.
  const accountOptions = useMemo<FilterOption[]>(() => brandOptions(accounts, brandsFor('account')), [accounts]);
  const [saving, setSaving] = useState(false);
  const [loading, setCarregando] = useState(!!id);
  const [errors, setErrors] = useState<{ description?: string; amount?: string; category?: string; account?: string; accountTo?: string }>({});

  // Saída pedida pelo pai (a data padrão e o tipo inicial não contam).
  const dirty = Boolean(
    description.trim() || amount.trim() || category || account.trim() || accountTo.trim() ||
    occurredOn !== today(),
  );
  useDirtyNotice(dirty, onDirtyChange);

  const exit = () => {
    if (onExit) { onExit(); return; }
    router.push(backTo);
  };

  // Sugestões de conta: só as que já foram usadas, sem carregar a lista inteira.
  useEffect(() => {
    let alive = true;
    fetchFinancialAccounts()
      .then((list) => { if (alive) setContas(list); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  // Edição: busca apenas a movimentação pedida, sem assinar realtime.
  useEffect(() => {
    if (!id) return;
    let alive = true;
    setCarregando(true);
    fetchFinancialEntry(id)
      .then((original) => {
        if (!alive) return;
        if (!original) {
          show('Movimentação não encontrada.', 'erro');
          router.replace(backTo);
          return;
        }
        if (original.category === 'savings') {
          setFormType('savings');
          setSavingsDirection(original.type === 'income' ? 'resgatar' : 'guardar');
        } else {
          setFormType(original.type);
        }
        setDescription(original.description);
        setAmount(toFieldValue(original.amount));
        setCategory(original.category);
        setAccount(original.account ?? '');
        setAccountTo(original.account_to ?? '');
        setOccurredOn(original.occurred_on);
        setCarregando(false);
      })
      .catch((e: Error) => {
        if (!alive) return;
        setCarregando(false);
        show('Erro ao carregar: ' + e.message, 'erro');
      });
    return () => { alive = false; };
  }, [id, show, router, backTo]);

  function switchKind(next: FormType) {
    setFormType(next);
    setCategory(next === 'savings' ? 'savings' : '');
    setErrors({});
    if (next === 'savings') setSavingsDirection('guardar');
  }

  async function save() {
    if (saving) return;
    const value = parseNumber(amount);
    const isTransfer = formType === 'transfer';
    const piggyBank = formType === 'savings';
    const typeDb: EntryKind = piggyBank
      ? (savingsDirection === 'guardar' ? 'expense' : 'income')
      : formType;
    const nextItems: typeof errors = {};
    if (!description.trim()) nextItems.description = 'Informe uma descrição.';
    if (!value || value <= 0) nextItems.amount = 'Informe um valor maior que zero.';
    if (isTransfer) {
      if (!account.trim()) nextItems.account = 'Informe a conta de origem.';
      if (!accountTo.trim()) nextItems.accountTo = 'Informe a conta de destino.';
      else if (account.trim() && account.trim() === accountTo.trim()) nextItems.accountTo = 'Escolha uma conta diferente da origem.';
    } else if (piggyBank) {
      if (!account.trim()) nextItems.account = 'Informe a conta.';
    } else if (!category.trim()) {
      nextItems.category = 'Escolha uma categoria.';
    }
    setErrors(nextItems);
    if (Object.keys(nextItems).length) return;

    setSaving(true);
    const payloadData = {
      type: typeDb,
      description: description.trim(),
      amount: Number((value ?? 0).toFixed(2)),
      // Transferência e caixinha usam códigos fixos; a categoria não se aplica.
      category: isTransfer ? 'transfer' : piggyBank ? PIGGY_BANK_CATEGORY : category,
      account: account.trim() || null,
      account_to: isTransfer ? accountTo.trim() : null,
      occurred_on: occurredOn || today(),
    };
    try {
      await saveFinancialEntry(payloadData, id);
    } catch (e) {
      show('Erro ao salvar: ' + (e as Error).message, 'erro');
      return;
    } finally {
      setSaving(false);
    }
    show(id ? 'Movimentação atualizada.' : 'Movimentação salva.', 'sucesso');
    router.push(de ? backTo : `${defaultDestination}&month=${monthKey(payloadData.occurred_on)}`);
  }

  if (!ready || (id && loading)) return <Skeleton className='h-64 rounded-3xl' />;

  const entryValue = type === 'income';
  const isTransfer = formType === 'transfer';
  const piggyBank = formType === 'savings';
  const TypeIcon = piggyBank ? Safe2Linear : entryTypeIcon(type);
  const CategoryIcon = categoryIcon(entryValue ? 'income' : 'expense', category);
  const value = parseNumber(amount);
  const total = value != null && value > 0 ? (entryValue || isTransfer || piggyBank ? value : -value) : null;
  const totalTone = isTransfer || piggyBank ? 'neutro' : entryValue ? 'sucesso' : 'erro';
  const totalLabel = isTransfer
    ? 'Valor transferido'
    : piggyBank
      ? entryValue
        ? 'Valor resgatado'
        : 'Valor guardado'
      : entryValue
        ? 'Total a receber'
        : 'Total a pagar';
  const saveText = id
      ? 'Salvar alterações'
      : isTransfer
        ? 'Salvar transferência'
        : piggyBank
          ? entryValue
            ? 'Salvar resgate'
            : 'Salvar na caixinha'
          : entryValue
            ? 'Salvar entrada'
            : 'Salvar saída';

  return (
    <div className='pb-44 lg:pb-4'>
      {hideHeader ? null : (
        <PageHeader
          title={id ? 'Editar movimentação' : 'Nova movimentação'}
          subtitle={id ? 'Ajuste os dados e salve' : 'Entrada, saída, transferência ou caixinha'}
          back
          onBack={exit}
          privacy={false}
        />
      )}

      <FormLayout>
        <div className='space-y-4'>
          <Surface className='p-5'>
            <SegmentedControl
              label='Tipo de movimentação'
              value={formType}
              onChange={switchKind}
              className='mb-5 max-[359px]:grid max-[359px]:grid-cols-2 max-[359px]:gap-1'
              expand
              options={[
                { value: 'income', label: 'Entrada' },
                { value: 'expense', label: 'Saída' },
                { value: 'transfer', label: 'Transf.', ariaText: 'Transferir' },
                { value: 'savings', label: 'Cofre', ariaText: 'Caixinha' },
              ]}
            />
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='sm:col-span-2'>
                <Input
                  label='Descrição'
                  leadingIcon={NotesLinear}
                  value={description}
                  onChange={(v) => {
                    setDescription(v);
                    if (errors.description) setErrors((current) => ({ ...current, description: undefined }));
                  }}
                  maxLength={MAX_DESCRIPTION}
                  autoComplete='off'
                  placeholder={
                    isTransfer
                      ? 'Transferência para a poupança'
                      : piggyBank
                        ? savingsDirection === 'resgatar'
                          ? 'Resgate da caixinha Viagem'
                          : 'Caixinha Viagem'
                        : entryValue
                          ? 'Salário de novembro'
                          : category === 'transfer'
                            ? 'Pix para Maria'
                            : 'Mercado da semana'
                  }
                  hint={
                    piggyBank
                      ? savingsDirection === 'guardar'
                        ? 'Sai do saldo disponível; fica guardado na caixinha.'
                        : 'Volta ao saldo disponível; não conta como entrada.'
                      : !isTransfer && !entryValue && category === 'transfer'
                        ? 'Inclua o nome de quem recebeu.'
                        : undefined
                  }
                  isInvalid={!!errors.description}
                  errorMessage={errors.description}
                />
              </div>
              <Input
                label={isTransfer ? 'Valor transferido (R$)' : 'Valor (R$)'}
                leadingIcon={DollarMinimalisticLinear}
                value={amount}
                onChange={(v) => {
                  setAmount(onlyNumbers(v));
                  if (errors.amount) setErrors((current) => ({ ...current, amount: undefined }));
                }}
                inputMode='decimal'
                autoComplete='off'
                placeholder='0,00'
                isInvalid={!!errors.amount}
                errorMessage={errors.amount}
                hint={
                  isTransfer
                    ? 'Muda de conta sem entrar em entradas ou saídas.'
                    : piggyBank
                      ? savingsDirection === 'guardar'
                        ? 'Sai do saldo disponível e fica guardado.'
                        : 'Volta ao saldo disponível.'
                      : entryValue
                        ? 'Dinheiro que entrou na conta.'
                        : 'Dinheiro que saiu da conta.'
                }
              />
            </div>
          </Surface>

          {piggyBank ? (
            <Surface className='p-5'>
              <SectionTitle icon={Safe2Linear}>Caixinha e data</SectionTitle>
              <p className='mt-1 text-caption-1-regular text-text-tertiary'>
                É um lançamento só: guardar tira do saldo disponível; resgatar devolve.
              </p>
              <div className='mt-4 grid gap-4'>
                <SegmentedControl
                  label='Movimento da caixinha'
                  value={savingsDirection}
                  onChange={(value) => setSavingsDirection(value === 'resgatar' ? 'resgatar' : 'guardar')}
                  expand
                  options={[
                    { value: 'guardar', label: 'Guardar' },
                    { value: 'resgatar', label: 'Resgatar' },
                  ]}
                />
                <FilterSelect
                  label={savingsDirection === 'guardar' ? 'De' : 'Para'}
                  icon={CardLinear}
                  value={account}
                  onChange={(next) => {
                    setAccount(next);
                    if (errors.account) setErrors((current) => ({ ...current, account: undefined }));
                  }}
                  options={accountOptions}
                  placeholder='Nubank'
                  hint={savingsDirection === 'guardar' ? 'Conta de onde o dinheiro saiu.' : 'Conta que recebe o resgate.'}
                  error={errors.account}
                />
                <LabeledDateField value={occurredOn} onChange={setOccurredOn} />
              </div>
            </Surface>
          ) : isTransfer ? (
            <Surface className='p-5'>
              <SectionTitle icon={TransferHorizontalLinear}>Contas e data</SectionTitle>
              <div className='mt-4 grid gap-4'>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <FilterSelect
                    label='De'
                    icon={CardLinear}
                    value={account}
                    onChange={(next) => {
                      setAccount(next);
                      if (errors.account) setErrors((current) => ({ ...current, account: undefined }));
                    }}
                    options={accountOptions}
                    placeholder='Nubank'
                    hint='Conta de origem.'
                    error={errors.account}
                  />
                  <FilterSelect
                    label='Para'
                    icon={CardLinear}
                    value={accountTo}
                    onChange={(next) => {
                      setAccountTo(next);
                      if (errors.accountTo) setErrors((current) => ({ ...current, accountTo: undefined }));
                    }}
                    options={accountOptions}
                    placeholder='Poupança'
                    hint='Conta de destino.'
                    error={errors.accountTo}
                  />
                </div>
                <LabeledDateField value={occurredOn} onChange={setOccurredOn} />
              </div>
            </Surface>
          ) : (
            <Surface className='p-5'>
              <SectionTitle icon={TagLinear}>Classificação e data</SectionTitle>
              <div className='mt-4 grid gap-4'>
                <CategoryPicker
                  type={entryValue ? 'income' : 'expense'}
                  value={category}
                  error={errors.category}
                  onChange={(next) => {
                    setCategory(next);
                    if (errors.category) setErrors((current) => ({ ...current, category: undefined }));
                  }}
                />
                <FilterSelect
                  label='Conta'
                  icon={CardLinear}
                  value={account}
                  onChange={setAccount}
                  options={accountOptions}
                  placeholder='Opcional'
                  hint='De onde o dinheiro saiu ou entrou.'
                />
                <LabeledDateField value={occurredOn} onChange={setOccurredOn} />
              </div>
            </Surface>
          )}
        </div>

        <Surface className='p-5 lg:sticky lg:top-6'>
          <SectionTitle icon={BillListLinear}>Resumo</SectionTitle>
          <div className='mt-4 space-y-3'>
            <SummaryLine icon={TypeIcon} label='Tipo'>
              <span className={isTransfer || piggyBank ? 'text-text-secondary' : entryValue ? 'text-state-success-text' : 'text-text-error-primary'}>
                {isTransfer
                  ? 'Transferência'
                  : piggyBank
                    ? entryValue
                      ? 'Resgate da caixinha'
                      : 'Caixinha'
                    : entryValue
                      ? 'Entrada'
                      : 'Saída'}
              </span>
            </SummaryLine>
            {piggyBank ? (
              <SummaryLine icon={CardLinear} label='Conta'>
                {account.trim() || '—'}
              </SummaryLine>
            ) : isTransfer ? (
              <>
                <SummaryLine icon={CardLinear} label='De'>
                  {account.trim() || '—'}
                </SummaryLine>
                <SummaryLine icon={CardLinear} label='Para'>
                  {accountTo.trim() || '—'}
                </SummaryLine>
              </>
            ) : (
              <>
                <SummaryLine icon={CategoryIcon} label='Categoria'>
                  {category ? categoryLabel(type, category) : '—'}
                </SummaryLine>
                <SummaryLine icon={CardLinear} label='Conta'>
                  {account.trim() || '—'}
                </SummaryLine>
              </>
            )}
            <SummaryLine icon={CalendarLinear} label='Data'>
              {occurredOn ? fmtDate(occurredOn) : '—'}
            </SummaryLine>
            <div className='border-t border-separator-border pt-3'>
              <Stat
                label={totalLabel}
                value={<Money value={total} tone={totalTone} />}
              />
            </div>
          </div>

          <FormActions
            saving={saving}
            saveLabel={saveText}
            onSave={save}
            onCancel={exit}
            totalLabel={totalLabel}
            total={<Money value={total} tone={totalTone} />}
          />
        </Surface>
      </FormLayout>
    </div>
  );
}
