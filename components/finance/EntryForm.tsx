'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { categoriesOf, monthKey, type EntryType } from '@/lib/finance';
import { fetchFinancialAccounts, fetchFinancialEntry } from '@/lib/finance-data';
import { hoje, lerNumero, paraCampo, soNumeros } from '@/lib/util';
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
import { useToast } from '@/components/ui/toast';
import CampoData from '@/components/CampoData';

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
          return (
            <button
              key={categoria.value}
              type='button'
              aria-pressed={ativo}
              onClick={() => onChange(categoria.value)}
              className={cx(
                'rounded-full border px-3 py-1.5 text-caption-1-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                ativo
                  ? 'border-accent-200 bg-accent-50 text-accent-700 dark:border-accent-800 dark:bg-accent-900/60 dark:text-accent-300'
                  : 'border-border-button-default text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
              )}
            >
              {categoria.label}
            </button>
          );
        })}
      </div>
      {error ? <p id='category-error' className='mt-1.5 text-caption-1-regular text-text-error-primary'>{error}</p> : null}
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

  return (
    <div className='pb-4'>
      {ocultarCabecalho ? null : (
        <PageHeader
          titulo={id ? 'Editar movimentação' : 'Nova movimentação'}
          voltar
          onVoltar={() => router.push(voltarPara)}
          privacidade={false}
        />
      )}
      <Surface className='flex flex-col gap-4 p-4'>
        <SegmentedControl
          rotulo='Tipo'
          valor={type}
          onChange={trocarTipo}
          expandir
          opcoes={[
            { valor: 'income', rotulo: 'Entrada' },
            { valor: 'expense', rotulo: 'Saída' },
          ]}
        />
        <Input
          label='Descrição'
          value={description}
          onChange={(v) => {
            setDescription(v);
            if (errors.description) setErrors((atual) => ({ ...atual, description: undefined }));
          }}
          maxLength={MAX_DESCRICAO}
          autoComplete='off'
          isInvalid={!!errors.description}
          errorMessage={errors.description}
        />
        <Input
          label='Valor (R$)'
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
        />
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
          value={account}
          onChange={setAccount}
          sugestoes={contas}
          placeholder='Opcional'
        />
        <div>
          <span className='mb-1 block text-body-2-medium text-text-secondary'>Data</span>
          <CampoData value={occurredOn} onChange={setOccurredOn} />
        </div>
        <div className='flex gap-2'>
          <Button onClick={salvar} disabled={saving}>
            {saving ? <><Spinner className='me-1.5' /> Salvando</> : 'Salvar'}
          </Button>
          <Button variant='secondary' onClick={() => router.push(voltarPara)}>Cancelar</Button>
        </div>
      </Surface>
    </div>
  );
}
