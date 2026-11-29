'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AddCircleLinear, AltArrowLeftLinear, AltArrowRightLinear,
  ArrowRightDownLinear, ArrowRightUpLinear, BillListLinear, FilterLinear,
  TransferHorizontalLinear, WadOfMoneyLinear, WalletLinear,
} from 'solar-icon-set';
import { useFinancialEntries } from '@/lib/use-finance';
import {
  accountBalances, currentMonth, monthKey, monthLabel, shiftMonth, summaryOf,
  categoryLabel, type EntryKind, type FinancialEntry,
} from '@/lib/finance';
import { fmtData } from '@/lib/util';
import { comRetorno } from '@/lib/retorno';
import { cx } from '@/utils/cx';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Money } from '@/components/ui/money';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton, SkeletonLinhas } from '@/components/ui/skeleton';
import { IconeBotao } from '@/components/ui/icone-botao';
import { EntryDialog } from '@/components/finance/EntryDialog';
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

  const porDia = useMemo(() => {
    const mapa = new Map<string, FinancialEntry[]>();
    for (const e of visiveis) mapa.set(e.occurred_on, [...(mapa.get(e.occurred_on) ?? []), e]);
    return [...mapa.entries()];
  }, [visiveis]);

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

      <Surface className='mb-4 p-4'>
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
      </Surface>

      {saldos.length ? (
        <Surface className='mb-4 p-4'>
          <div className='flex items-center gap-2.5'>
            <span className='grid size-8 shrink-0 place-items-center rounded-xl bg-background-tertiary-default text-text-secondary' aria-hidden>
              <WalletLinear size={16} />
            </span>
            <div className='min-w-0'>
              <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Contas</p>
              <p className='text-caption-1-regular text-text-tertiary'>Saldo a partir do histórico</p>
            </div>
          </div>
          <ul className='mt-2 divide-y divide-separator-border'>
            {saldos.map((saldo) => (
              <li key={saldo.account} className='flex items-center justify-between gap-3 py-2'>
                <span className='truncate text-body-2-regular text-text-secondary'>{saldo.account}</span>
                <Money valor={saldo.balance} className='shrink-0 text-body-2-medium tabular-nums' />
              </li>
            ))}
          </ul>
        </Surface>
      ) : null}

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
            {porDia.map(([dia, itens]) => (
              <section key={dia}>
                <p className='mb-1.5 px-1 text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>
                  {fmtData(dia)}
                </p>
                <Surface className='divide-y divide-separator-border'>
                  {itens.map((e) => {
                    const entrada = e.type === 'income';
                    const transferencia = e.type === 'transfer';
                    return (
                      <button
                        key={e.id}
                        type='button'
                        onClick={() => setAberta(e)}
                        className='flex w-full items-center gap-3 px-3 py-3 text-left transition-colors first:rounded-t-3xl last:rounded-b-3xl hover:bg-background-secondary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
                      >
                        <span
                          className={cx(
                            'grid size-9 shrink-0 place-items-center rounded-full bg-background-tertiary-default',
                            transferencia ? 'text-text-secondary' : entrada ? 'text-state-success-text' : 'text-text-error-primary',
                          )}
                        >
                          {transferencia
                            ? <TransferHorizontalLinear size={18} aria-hidden />
                            : entrada
                              ? <ArrowRightUpLinear size={18} aria-hidden />
                              : <ArrowRightDownLinear size={18} aria-hidden />}
                        </span>
                        <span className='min-w-0 flex-1'>
                          <span className='block truncate text-body-2-medium text-text-primary'>{e.description}</span>
                          <span className='block truncate text-caption-1-regular text-text-tertiary'>
                            {categoryLabel(e.type, e.category)}
                            {transferencia
                              ? e.account && e.account_to ? ` · ${e.account} → ${e.account_to}` : ''
                              : e.account ? ` · ${e.account}` : ''}
                          </span>
                        </span>
                        <Money
                          valor={transferencia ? e.amount : entrada ? e.amount : -e.amount}
                          tom={transferencia ? 'neutro' : 'auto'}
                          className='shrink-0 text-body-2-medium tabular-nums'
                        />
                      </button>
                    );
                  })}
                </Surface>
              </section>
            ))}

            <Surface className='flex items-center justify-between gap-2 px-4 py-3'>
              <span className='text-caption-1-regular text-text-tertiary'>Saldo acumulado</span>
              <Money valor={acumulado} className='text-body-2-medium tabular-nums' />
            </Surface>
          </div>
        )}
      </div>

      <EntryDialog entry={aberta} onFechar={() => setAberta(null)} />

      <DialogoFiltrosDinheiro
        aberto={filtrosAbertos}
        onFechar={() => setFiltrosAbertos(false)}
        conta={conta}
        setConta={setConta}
        contas={contas}
        ordem={ordem}
        setOrdem={setOrdem}
      />
    </div>
  );
}
