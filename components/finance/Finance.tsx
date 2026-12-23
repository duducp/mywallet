'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AddCircleLinear, BillListLinear } from 'solar-icon-set';
import { useFinancialEntries } from '@/lib/use-finance';
import { accountBalances, currentMonth, monthKey, summaryOf, type EntryKind, type FinancialEntry } from '@/lib/finance';
import { fmtDate } from '@/lib/format';
import { withReturn } from '@/lib/return-to';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Money } from '@/components/ui/money';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { EmptyState } from '@/components/ui/empty-state';
import { ListSkeleton } from '@/components/ui/skeleton';
import { DataView } from '@/components/ui/data-view';
import { EntryDialog } from '@/components/finance/EntryDialog';
import { EntryCard } from '@/components/finance/entry-card';
import { AccountsCard } from '@/components/finance/AccountsCard';
import { PiggyBankCard } from '@/components/finance/PiggyBankCard';
import { AccountDetailDialog } from '@/components/finance/AccountDetailDialog';
import { AdjustBalanceDialog } from '@/components/finance/AdjustBalanceDialog';
import { useEntryColumns } from '@/components/finance/entry-columns';
import { FilterChip } from '@/components/ui/filter-chip';
import { FiltersButton, NewButton, ListHeader, countLabel, ActiveFilters, EmptyFiltered } from '@/components/ui/list-header';
import { MonthSummary } from '@/components/finance/MonthSummary';
import { MoneyFiltersDialog, type MoneyOrder } from '@/components/finance/money-filters-dialog';

type Filter = 'all' | EntryKind;

export default function Finance({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const { entries, loading, loadError, reload } = useFinancialEntries();
  const [filter, setFiltro] = useState<Filter>('all');
  const [account, setConta] = useState('');
  const [order, setOrdem] = useState<MoneyOrder>('recentes');
  const [filtersOpen, setFiltrosAbertos] = useState(false);
  const [accountDetail, setDetalheConta] = useState<string | null>(null);
  const [adjustAccount, setAjusteConta] = useState<string | null>(null);
  const [openEntry, setAberta] = useState<FinancialEntry | null>(null);

  // Contas conhecidas vêm do próprio histórico (origem e destino).
  const accounts = useMemo(() => {
    const names = entries
      .flatMap((e) => [e.account, e.account_to])
      .filter((name): name is string => typeof name === 'string' && name.trim() !== '');
    return [...new Set(names)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [entries]);

  const rawMonth = params.get('month');
  const month = rawMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth) ? rawMonth : currentMonth();
  const accumulated = useMemo(() => summaryOf(entries).balance, [entries]);
  const balances = useMemo(() => accountBalances(entries), [entries]);

  function goToMonth(next: string) {
    const url = embedded ? `/wallet?tab=money&month=${next}` : `/finance?month=${next}`;
    router.replace(url, { scroll: false });
  }

  // O diálogo de filtros só tem a conta; o tipo fica no controle segmentado.
  const filterCount = account ? 1 : 0;
  const hasFilter = !!account || filter !== 'all';
  const clearFilters = () => { setFiltro('all'); setConta(''); };

  const visibleItems = useMemo(() => {
    const list = entries
      .filter((e) => monthKey(e.occurred_on) === month)
      .filter((e) => filter === 'all' || e.type === filter)
      .filter((e) => !account || (e.type === 'transfer' ? e.account === account || e.account_to === account : e.account === account));
    return order === 'antigas' ? [...list].reverse() : list;
  }, [entries, month, filter, account, order]);

  // Número de exibição: posição da movimentação no histórico, do mais antigo
  // para o mais novo (não muda com filtro nem com o mês aberto).
  const entryNumbers = useMemo(() => {
    const sorted = [...entries].sort(
      (a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
    );
    const map = new Map<string, number>();
    sorted.forEach((e, i) => map.set(e.id, i + 1));
    return map;
  }, [entries]);
  const columns = useEntryColumns(entryNumbers);

  useEffect(() => {
    router.prefetch('/new?tab=money');
    router.prefetch('/');
  }, [router]);

  // Volta para o mês aberto na aba Dinheiro, não só para a aba.
  const moneyReturn = embedded ? `/wallet?tab=money&month=${month}` : '/wallet?tab=money';
  const newEntryHref = withReturn('/new?tab=money', moneyReturn);

  return (
    <div className={embedded ? '' : 'pb-4'}>
      {embedded ? null : (
        <PageHeader
          title='Dinheiro'
          subtitle='Entradas, saídas e transferências do seu dinheiro'
        />
      )}

      <MonthSummary entries={entries} month={month} onChangeMonth={goToMonth} />

      <PiggyBankCard entries={entries} />

      {balances.length ? <AccountsCard balances={balances} active={account} onOpen={setDetalheConta} /> : null}

      <ListHeader
        title='Movimentações'
        count={countLabel(visibleItems.length, 'movimentação', 'movimentações')}
        actions={
          <>
            <FiltersButton assets={filterCount} onClick={() => setFiltrosAbertos(true)} />
            <NewButton label='Nova movimentação' onClick={() => router.push(newEntryHref)} />
          </>
        }
      />

      {account ? (
        <ActiveFilters onClearAll={filter !== 'all' ? clearFilters : undefined}>
          <FilterChip onClear={() => setConta('')}>{account}</FilterChip>
        </ActiveFilters>
      ) : null}

      <SegmentedControl
        label='Filtrar por tipo'
        value={filter}
        onChange={setFiltro}
        expand
        className='w-full sm:w-auto'
        options={[
          { value: 'all', label: 'Todas' },
          { value: 'income', label: 'Entradas' },
          { value: 'expense', label: 'Saídas' },
          { value: 'transfer', label: 'Transf.', ariaText: 'Transferências' },
        ]}
      />

      <div className='mt-4'>
        {loading && !entries.length ? (
          <ListSkeleton />
        ) : loadError && !entries.length ? (
          <EmptyState
            icon={BillListLinear}
            title='Não foi possível carregar suas movimentações'
            description='Verifique a conexão e tente de novo.'
          >
            <Button variant='secondary' onClick={() => reload(true)}>Tentar de novo</Button>
          </EmptyState>
        ) : !visibleItems.length ? (
          hasFilter ? (
            <EmptyFiltered description='Ajuste ou limpe os filtros para ver suas movimentações.' onClear={clearFilters} />
          ) : (
            <EmptyState
              icon={BillListLinear}
              title='Nenhuma movimentação neste mês'
              description='Registre uma entrada, saída ou transferência para acompanhar o saldo.'
            >
              <Button leadingIcon={AddCircleLinear} onClick={() => router.push(newEntryHref)}>Nova movimentação</Button>
            </EmptyState>
          )
        ) : (
          <div className='flex flex-col gap-4'>
            <DataView
              items={visibleItems}
              columns={columns}
              itemKey={(e) => e.id}
              onItemClick={(e) => setAberta(e)}
              itemLabel={(e) => `Ver detalhes da movimentação #${entryNumbers.get(e.id) ?? '-'} de ${fmtDate(e.occurred_on)}`}
              card={(e) => <EntryCard entry={e} num={entryNumbers.get(e.id)} />}
            />

            <Surface className='flex items-center justify-between gap-2 px-4 py-3'>
              <span className='text-caption-1-regular text-text-tertiary'>Saldo acumulado</span>
              <Money value={accumulated} className='text-body-2-medium tabular-nums' />
            </Surface>
          </div>
        )}
      </div>

      <EntryDialog
        entry={openEntry}
        num={openEntry ? entryNumbers.get(openEntry.id) : undefined}
        returnTo={moneyReturn}
        onClose={() => setAberta(null)}
        onUpdated={(description) => {
          setAberta((current) => (current ? { ...current, description } : current));
          void reload();
        }}
      />

      <MoneyFiltersDialog
        isOpen={filtersOpen}
        onClose={() => setFiltrosAbertos(false)}
        account={account}
        setConta={setConta}
        accounts={accounts}
        order={order}
        setOrdem={setOrdem}
      />

      <AccountDetailDialog
        account={accountDetail}
        entries={entries}
        onClose={() => setDetalheConta(null)}
        onViewEntries={(name) => { setConta(name); setDetalheConta(null); }}
        onAdjust={(name) => { setAjusteConta(name); setDetalheConta(null); }}
      />

      <AdjustBalanceDialog
        account={adjustAccount}
        currentBalance={balances.find((balance) => balance.account === adjustAccount)?.balance ?? 0}
        onClose={() => setAjusteConta(null)}
        onAdjusted={() => { setAjusteConta(null); void reload(); }}
      />
    </div>
  );
}
