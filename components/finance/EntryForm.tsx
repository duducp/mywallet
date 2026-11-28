'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { categoriesOf, monthKey, type EntryType } from '@/lib/finance';
import { hoje, lerNumero, paraCampo, soNumeros } from '@/lib/util';
import { destinoRetorno } from '@/lib/retorno';
import { useSessao } from '@/lib/useSessao';
import { useFinancialEntries } from '@/lib/use-finance';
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

export default function EntryForm({ id }: { id?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const pronto = useSessao();
  const { mostrar } = useToast();
  const { entries, loading } = useFinancialEntries();

  const de = params.get('de');
  const voltarPara = destinoRetorno(de, '/finance');

  const [type, setType] = useState<EntryType>(() => (params.get('type') === 'income' ? 'income' : 'expense'));
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [account, setAccount] = useState('');
  const [occurredOn, setOccurredOn] = useState(hoje());
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ description?: string; amount?: string; category?: string }>({});
  const [carregado, setCarregado] = useState(!id);
  const naoEncontrada = useRef(false);

  // Preenche o formulário com a movimentação quando ela chega do cache/rede.
  useEffect(() => {
    if (!id || carregado) return;
    const original = entries.find((e) => e.id === id);
    if (!original) {
      if (!loading && !naoEncontrada.current) {
        naoEncontrada.current = true;
        mostrar('Movimentação não encontrada.', 'erro');
        router.replace(voltarPara);
      }
      return;
    }
    setType(original.type);
    setDescription(original.description);
    setAmount(paraCampo(original.amount));
    setCategory(original.category);
    setAccount(original.account ?? '');
    setOccurredOn(original.occurred_on);
    setCarregado(true);
  }, [id, entries, loading, carregado, mostrar, router, voltarPara]);

  const categorias = useMemo(() => categoriesOf(type), [type]);
  const contas = useMemo(
    () => [...new Set(entries.map((e) => e.account).filter((a): a is string => !!a))].sort(),
    [entries],
  );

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
    router.push(de ? voltarPara : `/finance?month=${monthKey(dados.occurred_on)}`);
  }

  if (!pronto || (id && !carregado)) return <Skeleton className='h-64 rounded-3xl' />;

  return (
    <div className='pb-4'>
      <PageHeader
        titulo={id ? 'Editar movimentação' : 'Nova movimentação'}
        voltar
        onVoltar={() => router.push(voltarPara)}
        privacidade={false}
      />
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
        <CampoSugestoes
          label='Categoria'
          value={categorias.find((c) => c.value === category)?.label ?? ''}
          onChange={(texto) => {
            const achada = categorias.find((c) => c.label.toLowerCase() === texto.trim().toLowerCase());
            setCategory(achada?.value ?? '');
            if (achada && errors.category) setErrors((atual) => ({ ...atual, category: undefined }));
          }}
          sugestoes={categorias.map((c) => c.label)}
          hint={errors.category}
        />
        <CampoSugestoes
          label='Conta'
          value={account}
          onChange={setAccount}
          sugestoes={contas}
          placeholder='Opcional'
        />
        <CampoData value={occurredOn} onChange={setOccurredOn} />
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
