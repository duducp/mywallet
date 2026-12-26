'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AddCircleLinear, BillListLinear, CardLinear } from 'solar-icon-set';
import { useFinancialEntries } from '@/lib/use-finance';
import { accountBalances, cashBalance, categoryLabel, currentMonth, isCryptoMove, monthKey, type EntryKind, type FinancialEntry } from '@/lib/finance';
import { dayTitle, fmtDate } from '@/lib/format';
import { isNeutralEntry, entryAmount } from '@/lib/money-entry';
import { usePlanning } from '@/lib/use-planning';
import { matchesSearch } from '@/lib/util';
import { withReturn } from '@/lib/return-to';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { EmptyState } from '@/components/ui/empty-state';
import { ListSkeleton } from '@/components/ui/skeleton';
import { DataView } from '@/components/ui/data-view';
import { EntryDialog } from '@/components/finance/EntryDialog';
import { EntryCard } from '@/components/finance/entry-card';
import { AccountsCard } from '@/components/finance/AccountsCard';
import { RecurringCard } from '@/components/finance/RecurringCard';
import { PiggyBankCard } from '@/components/finance/PiggyBankCard';
import { AccountDetailDialog } from '@/components/finance/AccountDetailDialog';
import { AdjustBalanceDialog } from '@/components/finance/AdjustBalanceDialog';
import { useEntryColumns } from '@/components/finance/entry-columns';
import { SearchField } from '@/components/ui/search-field';
import { ToggleChip } from '@/components/ui/toggle-chip';
import { CategoriesCard } from '@/components/finance/CategoriesCard';
import { FilterChip } from '@/components/ui/filter-chip';
import { cx } from '@/utils/cx';
import { Money } from '@/components/ui/money';
import { FiltersButton, NewButton, SearchToggle, ListHeader, countLabel, ActiveFilters, EmptyFiltered } from '@/components/ui/list-header';
import { MonthSummary } from '@/components/finance/MonthSummary';
import { MoneyFiltersDialog, type MoneyOrder } from '@/components/finance/money-filters-dialog';

type Filter = 'all' | EntryKind;
type Section = 'entries' | 'accounts' | 'categories';

const TYPE_FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'income', label: 'Entradas' },
  { value: 'expense', label: 'Saídas' },
  { value: 'transfer', label: 'Transferências' },
];
// Sem busca a lista é só do mês; com busca ela varre o histórico inteiro.
const MAX_VISIBLE = 100;

/** Saldo do dia; transferência, caixinha e cripto só mudam o dinheiro de lugar. */
function DayTotal({ entries }: { entries: FinancialEntry[] }) {
  const flow = entries.filter((e) => !isNeutralEntry(e));
  // Com um item só, o total repetiria o valor da linha.
  if (flow.length < 2) return null;
  return <Money value={flow.reduce((sum, e) => sum + entryAmount(e).value, 0)} tone='neutro' className='tabular-nums' />;
}

export default function Finance({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const { entries, loading, loadError, reload } = useFinancialEntries();
  const { planning, reload: reloadPlanning } = usePlanning();
  const [filter, setFiltro] = useState<Filter>('all');
  const [section, setSection] = useState<Section>('entries');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [account, setConta] = useState('');
  const [order, setOrdem] = useState<MoneyOrder>('recentes');
  const [filtersOpen, setFiltrosAbertos] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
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
  const available = useMemo(() => cashBalance(entries), [entries]);
  const categories = useMemo(
    () => [...new Set(entries.map((e) => categoryLabel(e.type, e.category)))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [entries],
  );
  const searching = search.trim() !== '';
  const balances = useMemo(() => accountBalances(entries), [entries]);

  function goToMonth(next: string) {
    const url = embedded ? `/wallet?tab=money&month=${next}` : `/finance?month=${next}`;
    router.replace(url, { scroll: false });
  }

  const filterCount = [account, category].filter(Boolean).length;
  const hasFilter = filterCount > 0 || filter !== 'all' || searching;
  const clearFilters = () => { setFiltro('all'); setConta(''); setCategory(''); setSearch(''); };

  // Recolher também limpa: uma busca escondida deixaria a lista incompleta.
  const toggleSearch = () => { if (searchOpen) setSearch(''); setSearchOpen(!searchOpen); };

  function openCategory(label: string) {
    clearFilters();
    // “Outros” e “Ajuste” existem nos dois tipos; aqui interessam só as saídas.
    setFiltro('expense');
    setCategory(label);
    setSection('entries');
  }

  const matchingEntries = useMemo(() => {
    const list = entries
      .filter((e) => (searching
        ? matchesSearch(search, [e.description, e.account, e.account_to, categoryLabel(e.type, e.category)])
        : monthKey(e.occurred_on) === month))
      .filter((e) => filter === 'all' || e.type === filter)
      .filter((e) => !category || categoryLabel(e.type, e.category) === category)
      .filter((e) => !account || (e.type === 'transfer' ? e.account === account || e.account_to === account : e.account === account));
    return order === 'antigas' ? [...list].reverse() : list;
  }, [entries, month, filter, account, category, search, searching, order]);
  const visibleItems = searching ? matchingEntries.slice(0, MAX_VISIBLE) : matchingEntries;

  // Número de exibição: posição da movimentação no histórico, do mais antigo
  // para o mais novo (não muda com filtro nem com o mês aberto).
  const entryNumbers = useMemo(() => {
    // As derivadas de cripto não têm número próprio: apareceriam no meio e
    // mudariam o das outras.
    const sorted = entries.filter((e) => !isCryptoMove(e)).sort(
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
      ) : (
        <>
          <MonthSummary entries={entries} month={month} onChangeMonth={goToMonth} />

          <SegmentedControl
            label='Seções de Dinheiro'
            value={section}
            onChange={setSection}
            expand
            className='mb-3 lg:mb-4'
            options={[
              { value: 'entries', label: 'Extrato' },
              { value: 'accounts', label: 'Contas' },
              { value: 'categories', label: 'Categorias' },
            ]}
          />

          {section === 'accounts' ? (
            <>
              {balances.length ? (
                <AccountsCard balances={balances} available={available} active={account} onOpen={setDetalheConta} />
              ) : (
                <EmptyState
                  icon={CardLinear}
                  title='Nenhuma conta ainda'
                  description='Informe a conta ao registrar uma movimentação para ver o saldo de cada uma.'
                />
              )}
              <PiggyBankCard entries={entries} />
              <RecurringCard items={planning?.recurring ?? []} onChanged={() => void reloadPlanning()} />
            </>
          ) : null}

          {section === 'categories' ? (
            <CategoriesCard
              entries={entries}
              month={month}
              budgets={planning?.budgets ?? null}
              onOpenCategory={openCategory}
              onBudgetsChanged={() => void reloadPlanning()}
            />
          ) : null}

          {section === 'entries' ? (
            <section aria-label='Movimentações'>
              <ListHeader
                title='Movimentações'
                count={`${countLabel(matchingEntries.length, 'movimentação', 'movimentações')}${searching ? ' no histórico' : ''}`}
                actions={
                  <>
                    <SearchToggle label='Buscar movimentações' open={searchOpen} onClick={toggleSearch} />
                    <FiltersButton assets={filterCount} onClick={() => setFiltrosAbertos(true)} />
                    <NewButton label='Nova movimentação' onClick={() => router.push(newEntryHref)} />
                  </>
                }
              />

              <SearchField
                label='Buscar movimentações'
                placeholder='Buscar em todos os meses'
                value={search}
                onChange={setSearch}
                className={cx('mb-3', !searchOpen && 'max-sm:hidden')}
                key={String(searchOpen)}
                autoFocus={searchOpen}
              />

              <div
                role='group'
                aria-label='Filtrar por tipo'
                className='ticker-scroll -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0'
              >
                {TYPE_FILTERS.map(({ value, label }) => (
                  <ToggleChip key={value} active={filter === value} onClick={() => setFiltro(value)}>{label}</ToggleChip>
                ))}
              </div>

              {filterCount > 0 ? (
                <ActiveFilters onClearAll={clearFilters}>
                  {account ? <FilterChip onClear={() => setConta('')}>{account}</FilterChip> : null}
                  {category ? <FilterChip onClear={() => setCategory('')}>{category}</FilterChip> : null}
                </ActiveFilters>
              ) : null}

              {!visibleItems.length ? (
                hasFilter ? (
                  <EmptyFiltered description='Ajuste ou limpe a busca e os filtros para ver suas movimentações.' onClear={clearFilters} />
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
                <DataView
                  items={visibleItems}
                  columns={columns}
                  itemKey={(e) => e.id}
                  onItemClick={(e) => setAberta(e)}
                  itemLabel={(e) => `Ver detalhes da movimentação #${entryNumbers.get(e.id) ?? '-'} de ${fmtDate(e.occurred_on)}`}
                  card={(e) => <EntryCard entry={e} />}
                  group={{ key: (e) => e.occurred_on, title: dayTitle, side: (items) => <DayTotal entries={items} /> }}
                />
              )}

              {matchingEntries.length > visibleItems.length ? (
                <p className='mt-3 text-center text-caption-1-regular text-text-tertiary'>
                  Mostrando {visibleItems.length} de {matchingEntries.length}. Refine a busca para ver as demais.
                </p>
              ) : null}
            </section>
          ) : null}
        </>
      )}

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
        category={category}
        setCategory={setCategory}
        categories={categories}
        order={order}
        setOrdem={setOrdem}
      />

      <AccountDetailDialog
        account={accountDetail}
        entries={entries}
        onClose={() => setDetalheConta(null)}
        onViewEntries={(name) => { clearFilters(); setConta(name); setSection('entries'); setDetalheConta(null); }}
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
