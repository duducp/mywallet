'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AddCircleLinear, DocumentTextLinear, FilterLinear } from 'solar-icon-set';
import { EPS, type Transaction, type Position } from '@/lib/wallet';
import { fmtDate } from '@/lib/format';
import { useWalletData } from '@/lib/use-wallet';
import { withReturn } from '@/lib/return-to';
import { FilterChip } from '@/components/ui/filter-chip';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ListSkeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { DataView } from '@/components/ui/data-view';
import { FiltersButton, NewButton, ListHeader, countLabel, ActiveFilters, EmptyFiltered } from '@/components/ui/list-header';
import { WalletLoadError } from '@/components/wallet/wallet-load-error';
import { useShell } from '@/components/shell/shell-context';
import Finance from '@/components/finance/Finance';
import { AssetList } from '@/components/wallet/AssetList';
import { CryptoMonthSummary } from '@/components/wallet/CryptoMonthSummary';
import { TransactionCard } from '@/components/wallet/transaction-card';
import { useTransactionColumns } from '@/components/wallet/transaction-columns';
import { FiltersDialog } from '@/components/wallet/filters-dialog';
import { DeleteTransactionDialog } from '@/components/wallet/delete-transaction-dialog';
import { TransactionDetailDialog, PositionDetailDialog } from '@/components/wallet/detail-dialogs';
import { EMPTY_FILTER, useWalletList, type SortSection } from '@/components/wallet/use-wallet-list';

type Tab = 'crypto' | 'money';
// Dinheiro é a aba inicial; `posicoes` e `lancamentos` são URLs antigas de Cripto.
const tabFrom = (url: string | null): Tab =>
  url === 'crypto' ? 'crypto' : 'money';

export default function Wallet() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlTab = searchParams.get('tab');
  const { openChat } = useShell();
  const { transactions, posicoes: positions, result, series7d, loading, loadError, load } = useWalletData();
  const [tab, setAba] = useState<Tab>(() => tabFrom(urlTab));
  const [filtersOpen, setFiltrosAbertos] = useState(false);
  const [deleteTarget, setApagarAlvo] = useState<Transaction | null>(null);
  const [transactionDetail, setDetalheLanc] = useState<Transaction | null>(null);
  const [positionDetail, setDetalhePos] = useState<Position | null>(null);
  const {
    filter, setFiltro, filterCount, ativos: assets, platforms,
    list, visibleList, hasMore, loadMore, openPositions, withoutQuote,
    setSecaoOrdem, sortOptions, currentOrder, changeSortField, changeDirection,
  } = useWalletList(transactions, positions, result);

  // Mantém a aba sincronizada com a URL (Ativos / Lançamentos / Dinheiro).
  useEffect(() => {
    setAba(tabFrom(urlTab));
  }, [urlTab]);

  // Deixa as telas mais usadas pré-carregadas para a navegação parecer instantânea.
  useEffect(() => {
    router.prefetch('/new?tab=crypto');
    router.prefetch('/analysis');
    router.prefetch('/account');
    router.prefetch('/');
  }, [router]);

  const currentFrom = tab === 'money' ? '/wallet?tab=money' : '/wallet?tab=crypto';

  function changeTab(newItem: Tab) {
    if (newItem === tab) return;
    setAba(newItem);
    router.push(newItem === 'crypto' ? '/wallet?tab=crypto' : '/wallet', { scroll: false });
  }

  const hasBalance = positions.some((p) => Math.abs(p.balance) > EPS);
  const noData = loadError && transactions.length === 0;
  const newTransaction = () => router.push(withReturn('/new?tab=crypto', currentFrom));

  const goSell = (symbol: string, platform: string) => {
    const q = new URLSearchParams({ type: 'sale', symbol: symbol, platform: platform, from: currentFrom });
    router.push(`/new?${q.toString()}`);
  };

  function expandTransaction(l: Transaction) {
    setDetalheLanc(null);
    router.push(withReturn(`/details?type=transaction&id=${encodeURIComponent(l.id)}`, currentFrom));
  }

  function editTransaction(l: Transaction) {
    setDetalheLanc(null);
    router.push(withReturn('/edit/' + l.id, currentFrom));
  }

  function deleteTransaction(l: Transaction) {
    setDetalheLanc(null);
    setApagarAlvo(l);
  }

  function expandPosition(p: Position) {
    const q = new URLSearchParams({ type: 'position', symbol: p.symbol, platform: p.platform });
    setDetalhePos(null);
    router.push(withReturn('/details?' + q.toString(), currentFrom));
  }

  function sellPosition(p: Position) {
    setDetalhePos(null);
    goSell(p.symbol, p.platform);
  }

  const transactionColumns = useTransactionColumns(result);
  const actionsFor = (section: SortSection) => (
    <FiltersButton assets={filterCount} onClick={() => { setSecaoOrdem(section); setFiltrosAbertos(true); }} />
  );

  return (
    <div className='pb-4'>
      <PageHeader
        title='Carteira'
        subtitle='Suas posições de cripto e o seu dinheiro em um só lugar'
        actions={
          <IconButton
            icon={DocumentTextLinear}
            label='Relatório anual'
            onClick={() => router.push('/report')}
          />
        }
      />

      {!loading && !noData && withoutQuote > 0 && tab !== 'money' && (
        <p className='mb-3 text-body-2-regular text-text-tertiary'>
          {withoutQuote} ativo(s) sem cotação. O preço aparece quando a CoinGecko reconhece o identificador do ativo.
        </p>
      )}

      <div className='mb-3'>
        <SegmentedControl
          label='Seção da carteira'
          value={tab}
          onChange={changeTab}
          className='w-full sm:w-auto'
          options={[
            { value: 'money', label: 'Dinheiro' },
            { value: 'crypto', label: 'Cripto' },
          ]}
        />
      </div>

      {filterCount > 0 && tab !== 'money' && (
        <ActiveFilters onClearAll={() => setFiltro(EMPTY_FILTER)}>
          {filter.asset && <FilterChip onClear={() => setFiltro((p) => ({ ...p, asset: '' }))}>{filter.asset}</FilterChip>}
          {filter.platform && <FilterChip onClear={() => setFiltro((p) => ({ ...p, platform: '' }))}>{filter.platform}</FilterChip>}
          {filter.de && <FilterChip onClear={() => setFiltro((p) => ({ ...p, de: '' }))}>de {fmtDate(filter.de)}</FilterChip>}
          {filter.until && <FilterChip onClear={() => setFiltro((p) => ({ ...p, until: '' }))}>até {fmtDate(filter.until)}</FilterChip>}
        </ActiveFilters>
      )}

      {tab === 'money' ? (
        <Finance embedded />
      ) : loadError && transactions.length === 0 ? (
        <WalletLoadError onRetry={() => load(true)} />
      ) : loading ? (
        <ListSkeleton />
      ) : transactions.length === 0 ? (
        <EmptyState
          icon={AddCircleLinear}
          title='Nenhum lançamento ainda'
          description='Registre sua primeira compra ou peça ajuda ao assistente.'
        >
          <Button onClick={newTransaction} leadingIcon={AddCircleLinear}>Novo lançamento</Button>
          <Button variant='secondary' onClick={openChat}>Falar com o assistente</Button>
        </EmptyState>
      ) : (
        <div className='space-y-6'>
          <CryptoMonthSummary transactions={transactions} result={result} />

          {openPositions.length === 0 ? (
            <EmptyState
              icon={FilterLinear}
              title={hasBalance ? 'Nada com esses filtros' : 'Você não tem saldo em nenhum ativo'}
              description={hasBalance ? 'Ajuste os filtros para ver suas posições.' : 'Registre uma compra para começar a acompanhar suas posições.'}
            >
              <Button onClick={newTransaction} leadingIcon={AddCircleLinear}>Novo lançamento</Button>
            </EmptyState>
          ) : (
            <AssetList
              positions={openPositions}
              series7d={series7d}
              platforms={platforms}
              activePlatform={filter.platform}
              onFilterPlatform={(name) => setFiltro((p) => ({ ...p, platform: p.platform === name ? '' : name }))}
              onOpen={setDetalhePos}
              actions={actionsFor('posicoes')}
            />
          )}

          <section aria-label='Lançamentos'>
            <ListHeader
              title='Lançamentos'
              count={countLabel(list.length, 'lançamento', 'lançamentos')}
              actions={<>{actionsFor('lancamentos')}<NewButton label='Novo lançamento' onClick={newTransaction} /></>}
            />

            {list.length === 0 ? (
              <EmptyFiltered description='Ajuste ou limpe os filtros para ver seus lançamentos.' onClear={() => setFiltro(EMPTY_FILTER)} />
            ) : (
              <>
                <DataView
                  items={visibleList}
                  columns={transactionColumns}
                  itemKey={(l) => l.id}
                  onItemClick={(l) => setDetalheLanc(l)}
                  itemLabel={(l) => `Ver detalhes do lançamento #${l.numero ?? '-'} de ${l.simbolo}`}
                  card={(l) => <TransactionCard transaction={l} result={result.get(l.id) ?? null} />}
                />
                {hasMore ? (
                  <div className='mt-3 flex flex-col items-center gap-1.5'>
                    <Button
                      variant='secondary'
                      onClick={loadMore}
                    >
                      Carregar mais
                    </Button>
                    <span className='text-caption-1-regular text-text-tertiary'>
                      Mostrando {visibleList.length} de {list.length}
                    </span>
                  </div>
                ) : null}
              </>
            )}
          </section>
        </div>
      )}

      <FiltersDialog
        isOpen={filtersOpen}
        onClose={() => setFiltrosAbertos(false)}
        filter={filter}
        setFiltro={setFiltro}
        assets={assets}
        platforms={platforms}
        sortOptions={sortOptions}
        currentOrder={currentOrder}
        onChangeSortField={changeSortField}
        onChangeDirection={changeDirection}
      />

      <DeleteTransactionDialog
        transaction={deleteTarget}
        onClose={() => setApagarAlvo(null)}
        onDeleted={() => { setApagarAlvo(null); load(); }}
      />

      <TransactionDetailDialog
        transaction={transactionDetail}
        result={transactionDetail ? (result.get(transactionDetail.id) ?? null) : null}
        onClose={() => setDetalheLanc(null)}
        onExpand={expandTransaction}
        onEdit={editTransaction}
        onDelete={deleteTransaction}
      />

      <PositionDetailDialog
        positionItem={positionDetail}
        netWorth={positions.reduce((s, p) => s + (p.currentValue ?? 0), 0)}
        onClose={() => setDetalhePos(null)}
        onExpand={expandPosition}
        onSell={sellPosition}
      />
    </div>
  );
}
