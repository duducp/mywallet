'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { ComponentType, ReactNode } from 'react';
import {
  BillListLinear,
  CalendarLinear,
  CardLinear,
  DollarMinimalisticLinear,
  NotesLinear,
  TagLinear,
} from 'solar-icon-set';
import { supabase } from '@/lib/supabase';
import { categoriesOf, categoryLabel, monthKey, type EntryType } from '@/lib/finance';
import { fetchFinancialAccounts, fetchFinancialEntry } from '@/lib/finance-data';
import { hoje, lerNumero, paraCampo, soNumeros, fmtData } from '@/lib/util';
import { destinoRetorno } from '@/lib/retorno';
import { useSessao } from '@/lib/useSessao';
import { cx } from '@/utils/cx';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { CampoSugestoes } from '@/components/ui/campo-sugestoes';
import { Spinner } from '@/components/ui/spinner';
import { Skeleton } from '@/components/ui/skeleton';
import { Money } from '@/components/ui/money';
import { Stat } from '@/components/ui/stat';
import { useToast } from '@/components/ui/toast';
import CampoData from '@/components/CampoData';
import { categoryIcon, entryTypeIcon } from '@/components/finance/icons';

const MAX_DESCRICAO = 120;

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

// Linha do resumo com ícone: mantém o texto como informação principal.
function SummaryRow({ icon: Icone, label, children }: {
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className='flex items-center justify-between gap-3'>
      <span className='inline-flex shrink-0 items-center gap-1.5 text-body-2-regular text-text-tertiary'>
        <Icone className='size-4 text-foreground-icon-quaternary' aria-hidden />
        {label}
      </span>
      <span className='truncate text-body-2-medium text-text-primary'>{children}</span>
    </div>
  );
}

export default function EntryForm({ id, ocultarCabecalho = false }: { id?: string; ocultarCabecalho?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const pronto = useSessao();
  const { mostrar } = useToast();

  const de = params.get('de');
  const voltarPara = destinoRetorno(de, '/carteira?aba=dinheiro');
  const destinoPadrao = '/carteira?aba=dinheiro';

  const [type, setType] = useState<EntryType>(() => (params.get('type') === 'income' ? 'income' : 'expense'));
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [account, setAccount] = useState('');
  const [occurredOn, setOccurredOn] = useState(hoje());
  const [contas, setContas] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [carregando, setCarregando] = useState(!!id);
  const [errors, setErrors] = useState<{ description?: string; amount?: string; category?: string }>({});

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
        setType(original.type);
        setDescription(original.description);
        setAmount(paraCampo(original.amount));
        setCategory(original.category);
        setAccount(original.account ?? '');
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

  function trocarTipo(novo: EntryType) {
    setType(novo);
    setCategory('');
    setErrors((atual) => ({ ...atual, category: undefined }));
  }

  async function salvar() {
    if (saving) return;
    const valor = lerNumero(amount);
    const proximos: typeof errors = {};
    if (!description.trim()) proximos.description = 'Informe uma descrição.';
    if (!valor || valor <= 0) proximos.amount = 'Informe um valor maior que zero.';
    if (!category.trim()) proximos.category = 'Escolha uma categoria.';
    setErrors(proximos);
    if (Object.keys(proximos).length) return;

    setSaving(true);
    const dados = {
      type,
      description: description.trim(),
      amount: Number((valor ?? 0).toFixed(2)),
      category,
      account: account.trim() || null,
      occurred_on: occurredOn || hoje(),
    };
    const { error } = id
      ? await supabase.from('financial_entries').update(dados).eq('id', id)
      : await supabase.from('financial_entries').insert(dados);
    setSaving(false);
    if (error) {
      mostrar('Erro ao salvar: ' + error.message, 'erro');
      return;
    }
    mostrar(id ? 'Movimentação atualizada.' : 'Movimentação salva.', 'sucesso');
    router.push(de ? voltarPara : `${destinoPadrao}&month=${monthKey(dados.occurred_on)}`);
  }

  if (!pronto || (id && carregando)) return <Skeleton className='h-64 rounded-3xl' />;

  const entrada = type === 'income';
  const TypeIcon = entryTypeIcon(type);
  const CategoryIcon = categoryIcon(type, category);
  const valor = lerNumero(amount);
  const total = valor != null && valor > 0 ? (entrada ? valor : -valor) : null;
  const salvarTexto = saving
    ? <><Spinner className='me-1.5' /> Salvando</>
    : id ? 'Salvar alterações' : entrada ? 'Salvar entrada' : 'Salvar saída';

  return (
    <div className='pb-44 lg:pb-4'>
      {ocultarCabecalho ? null : (
        <PageHeader
          titulo={id ? 'Editar movimentação' : 'Nova movimentação'}
          subtitulo={id ? 'Ajuste os dados e salve' : 'Entrada ou saída de dinheiro'}
          voltar
          onVoltar={() => router.push(voltarPara)}
          privacidade={false}
        />
      )}

      <div className='grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]'>
        <div className='space-y-4'>
          <Surface className='p-5'>
            <SegmentedControl
              rotulo='Tipo de movimentação'
              valor={type}
              onChange={trocarTipo}
              className='mb-5'
              opcoes={[
                { valor: 'income', rotulo: 'Entrada', icone: entryTypeIcon('income') },
                { valor: 'expense', rotulo: 'Saída', icone: entryTypeIcon('expense') },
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
                  placeholder={entrada ? 'Salário de novembro' : 'Mercado da semana'}
                  isInvalid={!!errors.description}
                  errorMessage={errors.description}
                />
              </div>
              <Input
                label='Valor (R$)'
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
                hint={entrada ? 'Dinheiro que entrou na conta.' : 'Dinheiro que saiu da conta.'}
              />
            </div>
          </Surface>

          <Surface className='p-5'>
            <h2 className='flex items-center gap-2 text-title-3-semibold text-text-primary'>
              <TagLinear className='size-5 text-foreground-icon-tertiary' aria-hidden />
              Classificação e data
            </h2>
            <div className='mt-4 grid gap-4'>
              <CategoryPicker
                type={type}
                value={category}
                error={errors.category}
                onChange={(novo) => {
                  setCategory(novo);
                  if (errors.category) setErrors((atual) => ({ ...atual, category: undefined }));
                }}
              />
              <CampoSugestoes
                label='Conta'
                icone={CardLinear}
                value={account}
                onChange={setAccount}
                sugestoes={contas}
                placeholder='Opcional'
                hint='De onde o dinheiro saiu ou entrou.'
              />
              <div>
                <span className='mb-1 flex items-center gap-1.5 text-body-2-medium text-text-secondary'>
                  <CalendarLinear className='size-4 text-foreground-icon-quaternary' aria-hidden />
                  Data
                </span>
                <CampoData value={occurredOn} onChange={setOccurredOn} />
              </div>
            </div>
          </Surface>
        </div>

        <Surface className='p-5 lg:sticky lg:top-6'>
          <h2 className='flex items-center gap-2 text-title-3-semibold text-text-primary'>
            <BillListLinear className='size-5 text-foreground-icon-tertiary' aria-hidden />
            Resumo
          </h2>
          <div className='mt-4 space-y-3'>
            <SummaryRow icon={TypeIcon} label='Tipo'>
              <span className={entrada ? 'text-state-success-text' : 'text-text-error-primary'}>
                {entrada ? 'Entrada' : 'Saída'}
              </span>
            </SummaryRow>
            <SummaryRow icon={CategoryIcon} label='Categoria'>
              {category ? categoryLabel(type, category) : '—'}
            </SummaryRow>
            <SummaryRow icon={CardLinear} label='Conta'>
              {account.trim() || '—'}
            </SummaryRow>
            <SummaryRow icon={CalendarLinear} label='Data'>
              {occurredOn ? fmtData(occurredOn) : '—'}
            </SummaryRow>
            <div className='border-t border-separator-border pt-3'>
              <Stat
                rotulo={entrada ? 'Total a receber' : 'Total a pagar'}
                valor={<Money valor={total} tom={entrada ? 'sucesso' : 'erro'} />}
              />
            </div>
          </div>

          <div className='mt-5 hidden flex-col gap-2 lg:flex'>
            <Button onClick={salvar} disabled={saving} className='w-full'>
              {salvarTexto}
            </Button>
            <Button variant='secondary' onClick={() => router.push(voltarPara)} disabled={saving} className='w-full'>Cancelar</Button>
          </div>

          <div className='fixed inset-x-0 bottom-[var(--vv-keyboard,0px)] z-30 border-t border-separator-border bg-background-primary-default/95 px-4 pb-[calc(var(--spacing)*3_+_env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden'>
            <div className='mx-auto flex max-w-[560px] items-center gap-3'>
              <div className='min-w-0 flex-1'>
                <p className='text-caption-1-medium text-text-tertiary'>{entrada ? 'Total a receber' : 'Total a pagar'}</p>
                <p className='text-title-3-semibold tabular-nums text-text-primary'>
                  <Money valor={total} tom={entrada ? 'sucesso' : 'erro'} />
                </p>
              </div>
              <Button onClick={salvar} disabled={saving}>
                {saving ? <><Spinner className='me-1.5' /> Salvando</> : 'Salvar'}
              </Button>
            </div>
          </div>
        </Surface>
      </div>
    </div>
  );
}
