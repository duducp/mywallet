'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AddCircleLinear, AltArrowLeftLinear, AltArrowRightLinear,
  BillListLinear, FilterLinear, WadOfMoneyLinear,
} from 'solar-icon-set';
import { useFinancialEntries } from '@/lib/use-finance';
import {
  accountBalances, currentMonth, monthKey, monthLabel, shiftMonth, summaryOf,
  categoryLabel, type EntryKind, type FinancialEntry,
} from '@/lib/finance';
import { fmtData } from '@/lib/util';
import { comRetorno } from '@/lib/retorno';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Money } from '@/components/ui/money';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton, SkeletonLinhas } from '@/components/ui/skeleton';
import { IconeBotao } from '@/components/ui/icone-botao';
import { DataView } from '@/components/ui/data-view';
import { EntryDialog } from '@/components/finance/EntryDialog';
import { CartaoMovimentacao } from '@/components/finance/cartao-movimentacao';
import { ContasCard } from '@/components/finance/ContasCard';
import { CaixinhaCard } from '@/components/finance/CaixinhaCard';
import { DialogoDetalheConta } from '@/components/finance/DialogoDetalheConta';
import { DialogoAjustarSaldo } from '@/components/finance/DialogoAjustarSaldo';
import { BalanceLineChart } from '@/components/finance/BalanceLineChart';
import { useColunasMovimentacoes } from '@/components/finance/colunas-movimentacoes';
import { ChipFiltro } from '@/components/ui/chip-filtro';
import { DialogoFiltrosDinheiro, type OrdemDinheiro } from '@/components/finance/dialogo-filtros-dinheiro';

type Filtro = 'all' | EntryKind;

export default function Finance({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const { entries, loading, loadError, reload } = useFinancialEntries();
  const [filtro, setFiltro] = useState<Filtro>('all');
  const [conta, setConta] = useState('');
  const [ordem, setOrdem] = useState<OrdemDinheiro>('recentes');
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [detalheConta, setDetalheConta] = useState<string | null>(null);
  const [ajusteConta, setAjusteConta] = useState<string | null>(null);
  const [aberta, setAberta] = useState<FinancialEntry | null>(null);

  // Contas conhecidas vêm do próprio histórico (origem e destino).
  const contas = useMemo(() => {
    const nomes = entries
      .flatMap((e) => [e.account, e.account_to])
      .filter((nome): nome is string => typeof nome === 'string' && nome.trim() !== '');
    return [...new Set(nomes)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [entries]);

  const mesBruto = params.get('month');
  const mes = mesBruto && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesBruto) ? mesBruto : currentMonth();
  const resumo = useMemo(() => summaryOf(entries, mes), [entries, mes]);
  const acumulado = useMemo(() => summaryOf(entries).balance, [entries]);
  const saldos = useMemo(() => accountBalances(entries), [entries]);
  const temFluxo = useMemo(
    () => entries.some((e) => e.type !== 'transfer' && e.category !== 'savings' && monthKey(e.occurred_on) === mes),
    [entries, mes],
  );

  // Top categorias de saída do mês, para o gráfico do resumo (independe dos
  // filtros da lista: o card fala do mês inteiro).
  const categorias = useMemo(() => {
    const totais = new Map<string, number>();
    for (const entry of entries) {
      if (entry.type !== 'expense' || entry.category === 'savings' || monthKey(entry.occurred_on) !== mes) continue;
      const rotulo = categoryLabel('expense', entry.category);
      totais.set(rotulo, (totais.get(rotulo) ?? 0) + entry.amount);
    }
    const ordenadas = [...totais.entries()]
      .map(([rotulo, valor]) => ({ rotulo, valor }))
      .sort((a, b) => b.valor - a.valor);
    const topo = ordenadas.slice(0, 4);
    const resto = ordenadas.slice(4).reduce((soma, categoria) => soma + categoria.valor, 0);
    if (resto > 0) topo.push({ rotulo: 'Outros', valor: resto });
    return topo;
  }, [entries, mes]);

  function irParaMes(novo: string) {
    const url = embedded ? `/carteira?aba=dinheiro&month=${novo}` : `/finance?month=${novo}`;
    router.replace(url, { scroll: false });
  }

  const nFiltros = (conta ? 1 : 0) + (filtro !== 'all' ? 1 : 0);

  const visiveis = useMemo(() => {
    const lista = entries
      .filter((e) => monthKey(e.occurred_on) === mes)
      .filter((e) => filtro === 'all' || e.type === filtro)
      .filter((e) => !conta || (e.type === 'transfer' ? e.account === conta || e.account_to === conta : e.account === conta));
    return ordem === 'antigas' ? [...lista].reverse() : lista;
  }, [entries, mes, filtro, conta, ordem]);

  // Número de exibição: posição da movimentação no histórico, do mais antigo
  // para o mais novo (não muda com filtro nem com o mês aberto).
  const numeros = useMemo(() => {
    const ordenadas = [...entries].sort(
      (a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
    );
    const mapa = new Map<string, number>();
    ordenadas.forEach((e, i) => mapa.set(e.id, i + 1));
    return mapa;
  }, [entries]);
  const colunas = useColunasMovimentacoes(numeros);

  useEffect(() => {
    router.prefetch('/nova?aba=dinheiro');
    router.prefetch('/');
  }, [router]);

  // Volta para o mês aberto na aba Dinheiro, não só para a aba.
  const novaMovimentacao = comRetorno(
    '/nova?aba=dinheiro',
    embedded ? `/carteira?aba=dinheiro&month=${mes}` : '/carteira?aba=dinheiro',
  );

  const acoesNova = (
    <>
      <IconeBotao
        icone={AddCircleLinear}
        rotulo='Nova movimentação'
        onClick={() => router.push(novaMovimentacao)}
        className='sm:hidden'
      />
      <Button size='small' leadingIcon={AddCircleLinear} className='rounded-full max-sm:hidden' onClick={() => router.push(novaMovimentacao)}>
        Nova
      </Button>
    </>
  );

  return (
    <div className={embedded ? '' : 'pb-4'}>
      {embedded ? null : (
        <PageHeader
          titulo='Dinheiro'
          subtitulo='Entradas, saídas e transferências do seu dinheiro'
        />
      )}

      <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5'>
        <div className='flex items-center justify-between gap-3'>
          <div className='flex min-w-0 items-center gap-2.5'>
            <span
              className='grid size-8 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
              aria-hidden
            >
              <WadOfMoneyLinear size={16} />
            </span>
            <div className='min-w-0'>
              <p className='truncate text-caption-1-medium uppercase tracking-[0.08em] text-text-tertiary'>Resumo do mês</p>
              <p className='truncate text-caption-1-regular capitalize text-text-tertiary'>{monthLabel(mes)}</p>
            </div>
          </div>
          <div className='flex shrink-0 items-center gap-1'>
            <IconeBotao icone={AltArrowLeftLinear} rotulo='Mês anterior' onClick={() => irParaMes(shiftMonth(mes, -1))} />
            <IconeBotao icone={AltArrowRightLinear} rotulo='Próximo mês' onClick={() => irParaMes(shiftMonth(mes, 1))} />
          </div>
        </div>

        <div className='mt-4 grid grid-cols-2 gap-4 border-t border-separator-border pt-4 sm:grid-cols-3'>
          <Stat rotulo='Entradas' valor={<Money valor={resumo.income} tom='sucesso' />} />
          <Stat rotulo='Saídas' valor={<Money valor={-resumo.expense} tom='erro' />} />
          <Stat
            rotulo='Saldo do mês'
            valor={<Money valor={resumo.balance} />}
            className='col-span-2 sm:col-span-1'
          />
        </div>

        {mes !== currentMonth() ? (
          <button
            type='button'
            onClick={() => irParaMes(currentMonth())}
            className='mt-3 text-caption-1-medium text-accent-600 hover:underline dark:text-accent-400'
          >
            Voltar para este mês
          </button>
        ) : null}

        {categorias.length ? (
          <div className='mt-4 border-t border-separator-border pt-4'>
            <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>
              Saídas por categoria
            </p>
            <ul className='mt-2.5 space-y-2.5'>
              {categorias.map(({ rotulo, valor }) => {
                const pct = resumo.expense > 0 ? (valor / resumo.expense) * 100 : 0;
                const pctTexto = pct > 0 && pct < 1 ? '<1%' : `${Math.round(pct)}%`;
                return (
                  <li key={rotulo}>
                    <div className='flex items-baseline justify-between gap-3'>
                      <span className='min-w-0 truncate text-body-2-regular text-text-secondary'>{rotulo}</span>
                      <span className='shrink-0 text-caption-1-regular tabular-nums text-text-tertiary'>
                        <Money valor={valor} tom='neutro' />
                        <span aria-hidden> · </span>
                        {pctTexto}
                      </span>
                    </div>
                    <div className='mt-1 h-1.5 overflow-hidden rounded-full bg-background-tertiary-default' aria-hidden>
                      <div className='h-full rounded-full bg-accent-500' style={{ width: `${Math.min(100, Math.max(1, pct))}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {temFluxo ? (
          <div className='mt-4 border-t border-separator-border pt-4'>
            <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>
              Saldo acumulado no mês
            </p>
            <div className='mt-3'>
              <BalanceLineChart entries={entries} month={mes} />
            </div>
          </div>
        ) : null}
      </Surface>

      <CaixinhaCard entries={entries} />

      {saldos.length ? <ContasCard saldos={saldos} ativa={conta} onAbrir={setDetalheConta} /> : null}

      <div className='mb-3 flex items-center justify-between gap-3'>
        <div className='min-w-0'>
          <h2 className='text-title-3-semibold text-text-primary'>Movimentações</h2>
          <p className='text-caption-1-regular text-text-tertiary'>
            {visiveis.length} {visiveis.length === 1 ? 'movimentação' : 'movimentações'}
          </p>
        </div>
        <div className='flex shrink-0 items-center gap-2'>
          <Button
            variant='secondary'
            size='small'
            leadingIcon={FilterLinear}
            onClick={() => setFiltrosAbertos(true)}
            className='rounded-full'
          >
            Filtros{nFiltros > 0 ? ` (${nFiltros})` : ''}
          </Button>
          {acoesNova}
        </div>
      </div>

      {conta ? (
        <div className='mb-3 flex flex-wrap items-center gap-1.5'>
          <ChipFiltro onLimpar={() => setConta('')}>{conta}</ChipFiltro>
          {filtro !== 'all' ? (
            <button
              type='button'
              onClick={() => { setFiltro('all'); setConta(''); }}
              className='px-2 text-caption-1-medium text-text-tertiary underline-offset-2 hover:underline'
            >
              Limpar tudo
            </button>
          ) : null}
        </div>
      ) : null}

      <SegmentedControl
        rotulo='Filtrar por tipo'
        valor={filtro}
        onChange={setFiltro}
        expandir
        className='w-full sm:w-auto'
        opcoes={[
          { valor: 'all', rotulo: 'Todas' },
          { valor: 'income', rotulo: 'Entradas' },
          { valor: 'expense', rotulo: 'Saídas' },
          { valor: 'transfer', rotulo: 'Transf.', rotuloAcessivel: 'Transferências' },
        ]}
      />

      <div className='mt-4'>
        {loading && !entries.length ? (
          <div className='flex flex-col gap-2' aria-busy>
            <Skeleton className='h-16 w-full rounded-3xl' />
            <SkeletonLinhas linhas={5} />
          </div>
        ) : loadError && !entries.length ? (
          <EmptyState
            icone={BillListLinear}
            titulo='Não foi possível carregar suas movimentações'
            descricao='Verifique a conexão e tente de novo.'
          >
            <Button variant='secondary' onClick={() => reload(true)}>Tentar de novo</Button>
          </EmptyState>
        ) : !visiveis.length ? (
          nFiltros > 0 ? (
            <EmptyState
              icone={FilterLinear}
              titulo='Nada com esses filtros'
              descricao='Ajuste ou limpe os filtros para ver suas movimentações.'
            >
              <Button variant='secondary' onClick={() => { setFiltro('all'); setConta(''); }}>Limpar filtros</Button>
            </EmptyState>
          ) : (
            <EmptyState
              icone={BillListLinear}
              titulo='Nenhuma movimentação neste mês'
              descricao='Registre uma entrada, saída ou transferência para acompanhar o saldo.'
            >
              <Button leadingIcon={AddCircleLinear} onClick={() => router.push(novaMovimentacao)}>Nova movimentação</Button>
            </EmptyState>
          )
        ) : (
          <div className='flex flex-col gap-4'>
            <DataView
              itens={visiveis}
              colunas={colunas}
              chave={(e) => e.id}
              onItemClick={(e) => setAberta(e)}
              rotuloItem={(e) => `Ver detalhes da movimentação #${numeros.get(e.id) ?? '-'} de ${fmtData(e.occurred_on)}`}
              card={(e) => <CartaoMovimentacao entry={e} numero={numeros.get(e.id)} />}
            />

            <Surface className='flex items-center justify-between gap-2 px-4 py-3'>
              <span className='text-caption-1-regular text-text-tertiary'>Saldo acumulado</span>
              <Money valor={acumulado} className='text-body-2-medium tabular-nums' />
            </Surface>
          </div>
        )}
      </div>

      <EntryDialog
        entry={aberta}
        numero={aberta ? numeros.get(aberta.id) : undefined}
        onFechar={() => setAberta(null)}
        onAtualizada={(descricao) => {
          setAberta((atual) => (atual ? { ...atual, description: descricao } : atual));
          void reload();
        }}
      />

      <DialogoFiltrosDinheiro
        aberto={filtrosAbertos}
        onFechar={() => setFiltrosAbertos(false)}
        conta={conta}
        setConta={setConta}
        contas={contas}
        ordem={ordem}
        setOrdem={setOrdem}
      />

      <DialogoDetalheConta
        conta={detalheConta}
        entries={entries}
        onFechar={() => setDetalheConta(null)}
        onVerMovimentacoes={(nome) => { setConta(nome); setDetalheConta(null); }}
        onAjustar={(nome) => { setAjusteConta(nome); setDetalheConta(null); }}
      />

      <DialogoAjustarSaldo
        conta={ajusteConta}
        saldoAtual={saldos.find((saldo) => saldo.account === ajusteConta)?.balance ?? 0}
        onFechar={() => setAjusteConta(null)}
        onAjustado={() => { setAjusteConta(null); void reload(); }}
      />
    </div>
  );
}
