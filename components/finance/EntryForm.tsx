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
import { CAIXINHA_CATEGORY, categoriesOf, categoryLabel, monthKey, type EntryKind, type EntryType } from '@/lib/finance';
import { fetchFinancialAccounts, fetchFinancialEntry, saveFinancialEntry } from '@/lib/finance-data';
import { lerNumero, paraCampo, soNumeros } from '@/lib/util';
import { hoje, fmtData } from '@/lib/formato';
import { brandsFor, opcoesDeMarca } from '@/lib/brands';
import { destinoRetorno } from '@/lib/retorno';
import { useSessao } from '@/lib/useSessao';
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
import { AcoesFormulario, useAvisoSujo, CampoDataRotulado, LayoutFormulario, LinhaResumo, TituloSecao } from '@/components/ui/formulario';

const MAX_DESCRICAO = 120;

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
        {categoriesOf(type).map((categoria) => {
          const ativo = categoria.value === value;
          const Icone = categoryIcon(type, categoria.value);
          return (
            <button
              key={categoria.value}
              type='button'
              aria-pressed={ativo}
              onClick={() => onChange(categoria.value)}
              className={cx(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-caption-1-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                ativo
                  ? 'border-accent-200 bg-accent-50 text-accent-700 dark:border-accent-800 dark:bg-accent-900/60 dark:text-accent-300'
                  : 'border-border-button-default text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
              )}
            >
              <Icone className='size-3.5' aria-hidden />
              {categoria.label}
            </button>
          );
        })}
      </div>
      {error ? <p id='category-error' className='mt-1.5 text-caption-1-regular text-text-error-primary'>{error}</p> : null}
    </div>
  );
}

export default function EntryForm({ id, ocultarCabecalho = false, onSujoChange, onSair }: {
  id?: string;
  ocultarCabecalho?: boolean;
  /** Avisa o pai que há dados preenchidos (guarda de saída em /nova). */
  onSujoChange?: (sujo: boolean) => void;
  /** Saída pedida pelo pai (com confirmação); sem ela, navega direto. */
  onSair?: () => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const pronto = useSessao();
  const { mostrar } = useToast();

  const de = params.get('de');
  const voltarPara = destinoRetorno(de, '/carteira?aba=dinheiro');
  const destinoPadrao = '/carteira?aba=dinheiro';

  const [formType, setFormType] = useState<FormType>(() => {
    const t = params.get('type');
    if (t === 'savings' || t === 'caixinha') return 'savings';
    return t === 'income' || t === 'transfer' ? t : 'expense';
  });
  const [savingsDirection, setSavingsDirection] = useState<SavingsDirection>(
    () => (params.get('direcao') === 'resgatar' ? 'resgatar' : 'guardar'),
  );
  const type: EntryKind = formType === 'savings'
    ? (savingsDirection === 'guardar' ? 'expense' : 'income')
    : formType;
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [account, setAccount] = useState('');
  const [accountTo, setAccountTo] = useState('');
  const [occurredOn, setOccurredOn] = useState(hoje());
  const [contas, setContas] = useState<string[]>([]);

  // Contas já usadas primeiro; depois o catálogo de bancos e fintechs.
  const opcoesConta = useMemo<FilterOption[]>(() => opcoesDeMarca(contas, brandsFor('account')), [contas]);
  const [saving, setSaving] = useState(false);
  const [carregando, setCarregando] = useState(!!id);
  const [errors, setErrors] = useState<{ description?: string; amount?: string; category?: string; account?: string; accountTo?: string }>({});

  // Saída pedida pelo pai (a data padrão e o tipo inicial não contam).
  const sujo = Boolean(
    description.trim() || amount.trim() || category || account.trim() || accountTo.trim() ||
    occurredOn !== hoje(),
  );
  useAvisoSujo(sujo, onSujoChange);

  const sair = () => {
    if (onSair) { onSair(); return; }
    router.push(voltarPara);
  };

  // Sugestões de conta: só as que já foram usadas, sem carregar a lista inteira.
  useEffect(() => {
    let vivo = true;
    fetchFinancialAccounts()
      .then((lista) => { if (vivo) setContas(lista); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);

  // Edição: busca apenas a movimentação pedida, sem assinar realtime.
  useEffect(() => {
    if (!id) return;
    let vivo = true;
    setCarregando(true);
    fetchFinancialEntry(id)
      .then((original) => {
        if (!vivo) return;
        if (!original) {
          mostrar('Movimentação não encontrada.', 'erro');
          router.replace(voltarPara);
          return;
        }
        if (original.category === 'savings') {
          setFormType('savings');
          setSavingsDirection(original.type === 'income' ? 'resgatar' : 'guardar');
        } else {
          setFormType(original.type);
        }
        setDescription(original.description);
        setAmount(paraCampo(original.amount));
        setCategory(original.category);
        setAccount(original.account ?? '');
        setAccountTo(original.account_to ?? '');
        setOccurredOn(original.occurred_on);
        setCarregando(false);
      })
      .catch((e: Error) => {
        if (!vivo) return;
        setCarregando(false);
        mostrar('Erro ao carregar: ' + e.message, 'erro');
      });
    return () => { vivo = false; };
  }, [id, mostrar, router, voltarPara]);

  function trocarTipo(novo: FormType) {
    setFormType(novo);
    setCategory(novo === 'savings' ? 'savings' : '');
    setErrors({});
    if (novo === 'savings') setSavingsDirection('guardar');
  }

  async function salvar() {
    if (saving) return;
    const valor = lerNumero(amount);
    const transferencia = formType === 'transfer';
    const caixinha = formType === 'savings';
    const typeDb: EntryKind = caixinha
      ? (savingsDirection === 'guardar' ? 'expense' : 'income')
      : formType;
    const proximos: typeof errors = {};
    if (!description.trim()) proximos.description = 'Informe uma descrição.';
    if (!valor || valor <= 0) proximos.amount = 'Informe um valor maior que zero.';
    if (transferencia) {
      if (!account.trim()) proximos.account = 'Informe a conta de origem.';
      if (!accountTo.trim()) proximos.accountTo = 'Informe a conta de destino.';
      else if (account.trim() && account.trim() === accountTo.trim()) proximos.accountTo = 'Escolha uma conta diferente da origem.';
    } else if (caixinha) {
      if (!account.trim()) proximos.account = 'Informe a conta.';
    } else if (!category.trim()) {
      proximos.category = 'Escolha uma categoria.';
    }
    setErrors(proximos);
    if (Object.keys(proximos).length) return;

    setSaving(true);
    const dados = {
      type: typeDb,
      description: description.trim(),
      amount: Number((valor ?? 0).toFixed(2)),
      // Transferência e caixinha usam códigos fixos; a categoria não se aplica.
      category: transferencia ? 'transfer' : caixinha ? CAIXINHA_CATEGORY : category,
      account: account.trim() || null,
      account_to: transferencia ? accountTo.trim() : null,
      occurred_on: occurredOn || hoje(),
    };
    try {
      await saveFinancialEntry(dados, id);
    } catch (e) {
      mostrar('Erro ao salvar: ' + (e as Error).message, 'erro');
      return;
    } finally {
      setSaving(false);
    }
    mostrar(id ? 'Movimentação atualizada.' : 'Movimentação salva.', 'sucesso');
    router.push(de ? voltarPara : `${destinoPadrao}&month=${monthKey(dados.occurred_on)}`);
  }

  if (!pronto || (id && carregando)) return <Skeleton className='h-64 rounded-3xl' />;

  const entrada = type === 'income';
  const transferencia = formType === 'transfer';
  const caixinha = formType === 'savings';
  const TypeIcon = caixinha ? Safe2Linear : entryTypeIcon(type);
  const CategoryIcon = categoryIcon(entrada ? 'income' : 'expense', category);
  const valor = lerNumero(amount);
  const total = valor != null && valor > 0 ? (entrada || transferencia || caixinha ? valor : -valor) : null;
  const tomTotal = transferencia || caixinha ? 'neutro' : entrada ? 'sucesso' : 'erro';
  const rotuloTotal = transferencia
    ? 'Valor transferido'
    : caixinha
      ? entrada
        ? 'Valor resgatado'
        : 'Valor guardado'
      : entrada
        ? 'Total a receber'
        : 'Total a pagar';
  const salvarTexto = id
      ? 'Salvar alterações'
      : transferencia
        ? 'Salvar transferência'
        : caixinha
          ? entrada
            ? 'Salvar resgate'
            : 'Salvar na caixinha'
          : entrada
            ? 'Salvar entrada'
            : 'Salvar saída';

  return (
    <div className='pb-44 lg:pb-4'>
      {ocultarCabecalho ? null : (
        <PageHeader
          titulo={id ? 'Editar movimentação' : 'Nova movimentação'}
          subtitulo={id ? 'Ajuste os dados e salve' : 'Entrada, saída, transferência ou caixinha'}
          voltar
          onVoltar={sair}
          privacidade={false}
        />
      )}

      <LayoutFormulario>
        <div className='space-y-4'>
          <Surface className='p-5'>
            <SegmentedControl
              rotulo='Tipo de movimentação'
              valor={formType}
              onChange={trocarTipo}
              className='mb-5 max-[359px]:grid max-[359px]:grid-cols-2 max-[359px]:gap-1'
              expandir
              opcoes={[
                { valor: 'income', rotulo: 'Entrada' },
                { valor: 'expense', rotulo: 'Saída' },
                { valor: 'transfer', rotulo: 'Transf.', rotuloAcessivel: 'Transferir' },
                { valor: 'savings', rotulo: 'Cofre', rotuloAcessivel: 'Caixinha' },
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
                    if (errors.description) setErrors((atual) => ({ ...atual, description: undefined }));
                  }}
                  maxLength={MAX_DESCRICAO}
                  autoComplete='off'
                  placeholder={
                    transferencia
                      ? 'Transferência para a poupança'
                      : caixinha
                        ? savingsDirection === 'resgatar'
                          ? 'Resgate da caixinha Viagem'
                          : 'Caixinha Viagem'
                        : entrada
                          ? 'Salário de novembro'
                          : category === 'transfer'
                            ? 'Pix para Maria'
                            : 'Mercado da semana'
                  }
                  hint={
                    caixinha
                      ? savingsDirection === 'guardar'
                        ? 'Sai do saldo disponível; fica guardado na caixinha.'
                        : 'Volta ao saldo disponível; não conta como entrada.'
                      : !transferencia && !entrada && category === 'transfer'
                        ? 'Inclua o nome de quem recebeu.'
                        : undefined
                  }
                  isInvalid={!!errors.description}
                  errorMessage={errors.description}
                />
              </div>
              <Input
                label={transferencia ? 'Valor transferido (R$)' : 'Valor (R$)'}
                leadingIcon={DollarMinimalisticLinear}
                value={amount}
                onChange={(v) => {
                  setAmount(soNumeros(v));
                  if (errors.amount) setErrors((atual) => ({ ...atual, amount: undefined }));
                }}
                inputMode='decimal'
                autoComplete='off'
                placeholder='0,00'
                isInvalid={!!errors.amount}
                errorMessage={errors.amount}
                hint={
                  transferencia
                    ? 'Muda de conta sem entrar em entradas ou saídas.'
                    : caixinha
                      ? savingsDirection === 'guardar'
                        ? 'Sai do saldo disponível e fica guardado.'
                        : 'Volta ao saldo disponível.'
                      : entrada
                        ? 'Dinheiro que entrou na conta.'
                        : 'Dinheiro que saiu da conta.'
                }
              />
            </div>
          </Surface>

          {caixinha ? (
            <Surface className='p-5'>
              <TituloSecao icone={Safe2Linear}>Caixinha e data</TituloSecao>
              <p className='mt-1 text-caption-1-regular text-text-tertiary'>
                É um lançamento só: guardar tira do saldo disponível; resgatar devolve.
              </p>
              <div className='mt-4 grid gap-4'>
                <SegmentedControl
                  rotulo='Movimento da caixinha'
                  valor={savingsDirection}
                  onChange={(valor) => setSavingsDirection(valor === 'resgatar' ? 'resgatar' : 'guardar')}
                  expandir
                  opcoes={[
                    { valor: 'guardar', rotulo: 'Guardar' },
                    { valor: 'resgatar', rotulo: 'Resgatar' },
                  ]}
                />
                <FilterSelect
                  label={savingsDirection === 'guardar' ? 'De' : 'Para'}
                  icon={CardLinear}
                  value={account}
                  onChange={(novo) => {
                    setAccount(novo);
                    if (errors.account) setErrors((atual) => ({ ...atual, account: undefined }));
                  }}
                  options={opcoesConta}
                  placeholder='Nubank'
                  hint={savingsDirection === 'guardar' ? 'Conta de onde o dinheiro saiu.' : 'Conta que recebe o resgate.'}
                  error={errors.account}
                />
                <CampoDataRotulado value={occurredOn} onChange={setOccurredOn} />
              </div>
            </Surface>
          ) : transferencia ? (
            <Surface className='p-5'>
              <TituloSecao icone={TransferHorizontalLinear}>Contas e data</TituloSecao>
              <div className='mt-4 grid gap-4'>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <FilterSelect
                    label='De'
                    icon={CardLinear}
                    value={account}
                    onChange={(novo) => {
                      setAccount(novo);
                      if (errors.account) setErrors((atual) => ({ ...atual, account: undefined }));
                    }}
                    options={opcoesConta}
                    placeholder='Nubank'
                    hint='Conta de origem.'
                    error={errors.account}
                  />
                  <FilterSelect
                    label='Para'
                    icon={CardLinear}
                    value={accountTo}
                    onChange={(novo) => {
                      setAccountTo(novo);
                      if (errors.accountTo) setErrors((atual) => ({ ...atual, accountTo: undefined }));
                    }}
                    options={opcoesConta}
                    placeholder='Poupança'
                    hint='Conta de destino.'
                    error={errors.accountTo}
                  />
                </div>
                <CampoDataRotulado value={occurredOn} onChange={setOccurredOn} />
              </div>
            </Surface>
          ) : (
            <Surface className='p-5'>
              <TituloSecao icone={TagLinear}>Classificação e data</TituloSecao>
              <div className='mt-4 grid gap-4'>
                <CategoryPicker
                  type={entrada ? 'income' : 'expense'}
                  value={category}
                  error={errors.category}
                  onChange={(novo) => {
                    setCategory(novo);
                    if (errors.category) setErrors((atual) => ({ ...atual, category: undefined }));
                  }}
                />
                <FilterSelect
                  label='Conta'
                  icon={CardLinear}
                  value={account}
                  onChange={setAccount}
                  options={opcoesConta}
                  placeholder='Opcional'
                  hint='De onde o dinheiro saiu ou entrou.'
                />
                <CampoDataRotulado value={occurredOn} onChange={setOccurredOn} />
              </div>
            </Surface>
          )}
        </div>

        <Surface className='p-5 lg:sticky lg:top-6'>
          <TituloSecao icone={BillListLinear}>Resumo</TituloSecao>
          <div className='mt-4 space-y-3'>
            <LinhaResumo icone={TypeIcon} rotulo='Tipo'>
              <span className={transferencia || caixinha ? 'text-text-secondary' : entrada ? 'text-state-success-text' : 'text-text-error-primary'}>
                {transferencia
                  ? 'Transferência'
                  : caixinha
                    ? entrada
                      ? 'Resgate da caixinha'
                      : 'Caixinha'
                    : entrada
                      ? 'Entrada'
                      : 'Saída'}
              </span>
            </LinhaResumo>
            {caixinha ? (
              <LinhaResumo icone={CardLinear} rotulo='Conta'>
                {account.trim() || '—'}
              </LinhaResumo>
            ) : transferencia ? (
              <>
                <LinhaResumo icone={CardLinear} rotulo='De'>
                  {account.trim() || '—'}
                </LinhaResumo>
                <LinhaResumo icone={CardLinear} rotulo='Para'>
                  {accountTo.trim() || '—'}
                </LinhaResumo>
              </>
            ) : (
              <>
                <LinhaResumo icone={CategoryIcon} rotulo='Categoria'>
                  {category ? categoryLabel(type, category) : '—'}
                </LinhaResumo>
                <LinhaResumo icone={CardLinear} rotulo='Conta'>
                  {account.trim() || '—'}
                </LinhaResumo>
              </>
            )}
            <LinhaResumo icone={CalendarLinear} rotulo='Data'>
              {occurredOn ? fmtData(occurredOn) : '—'}
            </LinhaResumo>
            <div className='border-t border-separator-border pt-3'>
              <Stat
                rotulo={rotuloTotal}
                valor={<Money valor={total} tom={tomTotal} />}
              />
            </div>
          </div>

          <AcoesFormulario
            salvando={saving}
            rotuloSalvar={salvarTexto}
            onSalvar={salvar}
            onCancelar={sair}
            rotuloTotal={rotuloTotal}
            total={<Money valor={total} tom={tomTotal} />}
          />
        </Surface>
      </LayoutFormulario>
    </div>
  );
}
