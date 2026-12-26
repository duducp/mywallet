'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CalendarLinear,
  CardLinear,
  DollarMinimalisticLinear,
  NotesLinear,
  Safe2Linear,
  TagLinear,
  TransferHorizontalLinear,
} from 'solar-icon-set';
import { categoriesOf, categoryLabel, monthKey } from '@/lib/finance';
import { fetchEntryHabits, fetchFinancialEntry, saveFinancialEntry } from '@/lib/finance-data';
import { readFinanceCache } from '@/lib/finance-cache';
import { byUse, EMPTY_HABITS, habitsOf, type EntryHabits } from '@/lib/entry-habits';
import { saveRecurringEntry } from '@/lib/planning-data';
import { firstRecurrence } from '@/lib/planning';
import { usePlanning } from '@/lib/use-planning';
import {
  emptyEntryDraft, entryDraftOf, MAX_DESCRIPTION, resolveEntry, withEntryType, type EntryDraft, type EntryFormType,
} from '@/lib/entry-form';
import { onlyNumbers } from '@/lib/util';
import { fmtDate, today } from '@/lib/format';
import { brandsFor, brandOptions } from '@/lib/brands';
import { returnDestination } from '@/lib/return-to';
import { useFormCheck } from '@/lib/use-form-check';
import { useSession } from '@/lib/useSession';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { ChoiceChips } from '@/components/ui/choice-chips';
import { ErrorAlert } from '@/components/ui/error-alert';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { FilterSelect, type FilterOption } from '@/components/ui/filter-select';
import { Money } from '@/components/ui/money';
import { useToast } from '@/components/ui/toast';
import { categoryIcon, entryTypeIcon } from '@/components/finance/icons';
import { FormLayout, FormSkeleton, FormSummary, LabeledDateField, SectionTitle, SummaryLine, useDirtyNotice } from '@/components/ui/form-layout';

/** O que muda de texto entre os modos; `savings` separa guardar de resgatar. */
type Mode = 'income' | 'expense' | 'transfer' | 'deposit' | 'withdraw';

const COPY: Record<Mode, { name: string; total: string; save: string; amountHint: string; example: string }> = {
  income: { name: 'Entrada', total: 'Total a receber', save: 'Salvar entrada', amountHint: 'Dinheiro que entrou na conta.', example: 'Salário de novembro' },
  expense: { name: 'Saída', total: 'Total a pagar', save: 'Salvar saída', amountHint: 'Dinheiro que saiu da conta.', example: 'Mercado da semana' },
  transfer: { name: 'Transferência', total: 'Valor transferido', save: 'Salvar transferência', amountHint: 'Muda de conta sem entrar em entradas ou saídas.', example: 'Transferência para a poupança' },
  deposit: { name: 'Caixinha', total: 'Valor guardado', save: 'Salvar na caixinha', amountHint: 'Sai do saldo disponível e fica guardado.', example: 'Caixinha Viagem' },
  withdraw: { name: 'Resgate da caixinha', total: 'Valor resgatado', save: 'Salvar resgate', amountHint: 'Volta ao saldo disponível.', example: 'Caixinha Viagem' },
};

const DEFAULT_DESTINATION = '/wallet?tab=money';

/** Cadastro e edição de dinheiro. As regras ficam em lib/entry-form.ts. */
export default function EntryForm({ id, hideHeader = false, onDirtyChange, onExit }: {
  id?: string;
  hideHeader?: boolean;
  /** Avisa o pai que há dados não salvos (useExitGuard). */
  onDirtyChange?: (dirty: boolean) => void;
  /** Saída pedida pelo pai (com confirmação); sem ela, navega direto. */
  onExit?: () => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const ready = useSession();
  const { show } = useToast();

  const de = params.get('from');
  const backTo = returnDestination(de, DEFAULT_DESTINATION);

  // Modelo do “Repetir”: preenche o cadastro novo com os dados dela.
  const repeatId = id ? null : params.get('repeat');
  const sourceId = id ?? repeatId;

  // Vindo da Carteira ou do Início, o histórico já está em memória e o
  // formulário abre pronto, sem os chips mudarem de lugar depois.
  const [habits, setHabits] = useState<EntryHabits>(() => {
    const cached = readFinanceCache();
    return cached ? habitsOf(cached) : EMPTY_HABITS;
  });
  const { accounts } = habits;
  const [draft, setDraft] = useState<EntryDraft>(() => ({
    ...emptyEntryDraft(params),
    ...(sourceId ? {} : { account: habits.lastAccount }),
  }));
  // O que a tela trouxe preenchido não conta como dado digitado.
  const [initial, setInitial] = useState(draft);
  const [monthly, setMonthly] = useState(false);
  const { planning } = usePlanning();
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!!sourceId);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);

  // Contas já usadas primeiro; depois o catálogo de bancos e fintechs.
  const accountOptions = useMemo<FilterOption[]>(() => brandOptions(accounts, brandsFor('account')), [accounts]);
  const { type, isTransfer, piggyBank, amount, account, accountTo, errors, record } = useMemo(
    () => resolveEntry(draft, accounts),
    [draft, accounts],
  );
  const { formRef, shown, check, reset } = useFormCheck(errors);

  // Numa edição, trocar o tipo é uma alteração; num cadastro, não há o que perder.
  const dirty = (Object.keys(draft) as (keyof EntryDraft)[])
    .some((key) => (id || (key !== 'formType' && key !== 'withdrawing')) && draft[key] !== initial[key]) || monthly;
  useDirtyNotice(dirty, onDirtyChange);

  const change = (patch: Partial<EntryDraft>) => setDraft((current) => ({ ...current, ...patch }));

  const exit = () => {
    if (onExit) { onExit(); return; }
    router.push(backTo);
  };

  // Só sugestões: sem elas o campo de conta continua livre.
  useEffect(() => {
    if (readFinanceCache()) return;
    let alive = true;
    fetchEntryHabits()
      .then((loaded) => {
        if (!alive) return;
        setHabits(loaded);
        if (sourceId) return;
        const suggest = (current: EntryDraft) =>
          (current.account ? current : { ...current, account: loaded.lastAccount });
        setDraft(suggest);
        setInitial(suggest);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [sourceId]);

  // Edição e “Repetir”: busca apenas a movimentação pedida, sem assinar realtime.
  useEffect(() => {
    if (!sourceId) return;
    let alive = true;
    setLoading(true);
    setLoadError('');
    fetchFinancialEntry(sourceId)
      .then((original) => {
        if (!alive) return;
        if (!original) {
          show('Movimentação não encontrada.', 'erro');
          router.replace(backTo);
          return;
        }
        const loaded = id ? entryDraftOf(original) : { ...entryDraftOf(original), occurredOn: today() };
        setDraft(loaded);
        setInitial(loaded);
        setLoading(false);
      })
      .catch((e: Error) => {
        if (!alive) return;
        // Sem os dados originais, salvar gravaria um formulário vazio por cima.
        setLoadError(e.message);
        setLoading(false);
      });
    return () => { alive = false; };
  }, [id, sourceId, show, router, backTo, attempt]);

  async function save() {
    if (saving || !check() || !record) return;
    setSaving(true);
    try {
      await saveFinancialEntry(record, id);
    } catch (e) {
      show('Erro ao salvar: ' + (e as Error).message, 'erro');
      setSaving(false);
      return;
    }
    if (monthly && !id) {
      try {
        await saveRecurringEntry(record);
        show('Movimentação salva. Ela se repete todo mês.', 'sucesso');
      } catch (e) {
        // A movimentação já existe: ficar na tela levaria a salvá-la de novo.
        show('Movimentação salva, mas a repetição falhou: ' + (e as Error).message, 'erro');
      }
    } else {
      show(id ? 'Movimentação atualizada.' : 'Movimentação salva.', 'sucesso');
    }
    router.push(de ? backTo : `${DEFAULT_DESTINATION}&month=${monthKey(record.occurred_on)}`);
  }

  if (!ready || loading) return <FormSkeleton />;

  const mode: Mode = draft.formType === 'savings' ? (draft.withdrawing ? 'withdraw' : 'deposit') : draft.formType;
  const copy = COPY[mode];
  const categoryType = type === 'income' ? 'income' : 'expense';
  // “Ajuste” nasce do detalhe da conta; aqui só aparece ao editar um.
  const categoryOptions = byUse(categoriesOf(categoryType), categoryType, habits)
    .filter(({ value }) => value !== 'adjustment' || draft.category === 'adjustment');
  const toSomeone = mode === 'expense' && draft.category === 'transfer';
  const neutral = isTransfer || piggyBank;
  const total = (
    <Money
      value={amount > 0 ? (mode === 'expense' ? -amount : amount) : null}
      tone={neutral ? 'neutro' : type === 'income' ? 'sucesso' : 'erro'}
    />
  );

  const accountField = (props: { label: string; hint: string; placeholder?: string }) => (
    <FilterSelect
      placeholder='Nubank'
      {...props}
      icon={CardLinear}
      value={draft.account}
      onChange={(next) => change({ account: next })}
      options={accountOptions}
      error={shown.account}
    />
  );

  return (
    <div className='pb-44 lg:pb-4'>
      {hideHeader ? null : (
        <PageHeader
          title={id ? 'Editar movimentação' : 'Nova movimentação'}
          subtitle={id ? 'Ajuste os dados e salve' : 'Entrada, saída, transferência ou caixinha'}
          back
          onBack={exit}
          privacy={false}
          assistant={false}
        />
      )}

      {loadError ? (
        <ErrorAlert className='flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3'>
          <span>{loadError}</span>
          <Button variant='secondary' size='small' onClick={() => setAttempt((n) => n + 1)}>Tentar de novo</Button>
        </ErrorAlert>
      ) : (
        <FormLayout>
          <div ref={formRef} className='space-y-4'>
            <Surface className='p-5'>
              <SegmentedControl<EntryFormType>
                label='Tipo de movimentação'
                value={draft.formType}
                onChange={(next) => { setDraft(withEntryType(draft, next)); reset(); }}
                className='mb-5 max-[359px]:grid max-[359px]:grid-cols-2 max-[359px]:gap-1'
                expand
                options={[
                  { value: 'income', label: 'Entrada' },
                  { value: 'expense', label: 'Saída' },
                  { value: 'transfer', label: 'Transf.', ariaText: 'Transferir' },
                  { value: 'savings', label: 'Caixinha' },
                ]}
              />
              <Input
                label={isTransfer ? 'Valor transferido (R$)' : 'Valor (R$)'}
                leadingIcon={DollarMinimalisticLinear}
                value={draft.amount}
                onChange={(next) => change({ amount: onlyNumbers(next) })}
                inputMode='decimal'
                autoComplete='off'
                autoFocus={!sourceId}
                placeholder='0,00'
                isInvalid={!!shown.amount}
                errorMessage={shown.amount}
                hint={copy.amountHint}
              />
            </Surface>

            <Surface className='p-5'>
              <SectionTitle icon={piggyBank ? Safe2Linear : isTransfer ? TransferHorizontalLinear : TagLinear}>
                {piggyBank ? 'Caixinha e data' : isTransfer ? 'Contas e data' : 'Classificação e data'}
              </SectionTitle>
              <div className='mt-4 grid gap-4'>
                {piggyBank ? (
                  <>
                    <SegmentedControl
                      label='Movimento da caixinha'
                      value={draft.withdrawing ? 'withdraw' : 'deposit'}
                      onChange={(value) => change({ withdrawing: value === 'withdraw' })}
                      expand
                      options={[
                        { value: 'deposit', label: 'Guardar' },
                        { value: 'withdraw', label: 'Resgatar' },
                      ]}
                    />
                    {accountField(draft.withdrawing
                      ? { label: 'Para', hint: 'Conta que recebe o resgate.' }
                      : { label: 'De', hint: 'Conta de onde o dinheiro saiu.' })}
                  </>
                ) : isTransfer ? (
                  <div className='grid gap-4 sm:grid-cols-2'>
                    {accountField({ label: 'De', hint: 'Conta de origem.' })}
                    <FilterSelect
                      label='Para'
                      icon={CardLinear}
                      value={draft.accountTo}
                      onChange={(next) => change({ accountTo: next })}
                      options={accountOptions}
                      placeholder='Poupança'
                      hint='Conta de destino.'
                      error={shown.accountTo}
                    />
                  </div>
                ) : (
                  <>
                    <ChoiceChips
                      label='Categoria'
                      value={draft.category}
                      options={categoryOptions.map((category) => ({
                        ...category, icon: categoryIcon(categoryType, category.value),
                      }))}
                      onChange={(category) => change({ category })}
                      error={shown.category}
                    />
                    {accountField({ label: 'Conta', hint: 'De onde o dinheiro saiu ou entrou.', placeholder: 'Opcional' })}
                  </>
                )}
                <LabeledDateField
                  value={draft.occurredOn}
                  onChange={(occurredOn) => change({ occurredOn })}
                  error={shown.occurredOn}
                />
                {planning && !id ? (
                  <div>
                    <p className='mb-1.5 text-body-medium text-text-primary'>Repetição</p>
                    <SegmentedControl
                      label='Repetição'
                      value={monthly ? 'monthly' : 'once'}
                      onChange={(value) => setMonthly(value === 'monthly')}
                      expand
                      options={[
                        { value: 'once', label: 'Só desta vez' },
                        { value: 'monthly', label: 'Todo mês' },
                      ]}
                    />
                    {monthly && draft.occurredOn ? (
                      <p className='mt-1.5 text-caption-1-regular text-text-tertiary'>
                        Próxima em {fmtDate(firstRecurrence(draft.occurredOn, today()))}. Para mudar ou parar, veja Carteira → Contas.
                      </p>
                    ) : null}
                  </div>
                ) : null}
                <Input
                  label='Descrição (opcional)'
                  leadingIcon={NotesLinear}
                  value={draft.description}
                  onChange={(description) => change({ description })}
                  maxLength={MAX_DESCRIPTION}
                  autoComplete='off'
                  placeholder={toSomeone ? 'Pix para Maria' : copy.example}
                  hint={toSomeone ? 'Inclua o nome de quem recebeu.' : 'Em branco, usa o nome da categoria.'}
                />
              </div>
            </Surface>
          </div>

          <FormSummary
            saving={saving}
            saveLabel={id ? 'Salvar alterações' : copy.save}
            onSave={save}
            onCancel={exit}
            totalLabel={copy.total}
            total={total}
          >
            <SummaryLine icon={piggyBank ? Safe2Linear : entryTypeIcon(type)} label='Tipo'>
              <span className={neutral ? 'text-text-secondary' : type === 'income' ? 'text-state-success-text' : 'text-text-error-primary'}>
                {copy.name}
              </span>
            </SummaryLine>
            {neutral ? null : (
              <SummaryLine icon={categoryIcon(categoryType, draft.category)} label='Categoria'>
                {draft.category ? categoryLabel(type, draft.category) : '—'}
              </SummaryLine>
            )}
            <SummaryLine icon={CardLinear} label={isTransfer ? 'De' : 'Conta'}>{account || '—'}</SummaryLine>
            {isTransfer ? <SummaryLine icon={CardLinear} label='Para'>{accountTo || '—'}</SummaryLine> : null}
            <SummaryLine icon={CalendarLinear} label='Data'>
              {draft.occurredOn ? fmtDate(draft.occurredOn) : '—'}
            </SummaryLine>
          </FormSummary>
        </FormLayout>
      )}
    </div>
  );
}
