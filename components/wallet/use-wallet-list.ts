'use client';

import { useEffect, useMemo, useState } from 'react';
import { EPS, isSale, transactionTotal, type Transaction, type Position } from '@/lib/wallet';
import { matchesSearch } from '@/lib/util';
import { transactionLabel } from '@/lib/transaction';
import type { WalletFilter } from '@/components/wallet/filters-dialog';

export type SortSection = 'posicoes' | 'lancamentos';
type Dir = 'asc' | 'desc';
type TransactionSortField = 'data' | 'numero' | 'valor' | 'resultado' | 'cotacao' | 'quantidade';
type PositionSortField = 'custo' | 'lucro' | 'cotacao' | 'saldo' | 'ativo';

export const EMPTY_FILTER: WalletFilter = { asset: '', platform: '', de: '', until: '' };
// A lista é renderizada em blocos; os cálculos continuam usando todos os
// lançamentos (custo médio e realizado).
const TRANSACTIONS_PAGE_SIZE = 50;
const TRANSACTION_SORT_OPTIONS: { v: TransactionSortField; t: string }[] = [
  { v: 'data', t: 'Data' },
  { v: 'numero', t: 'Número' },
  { v: 'valor', t: 'Valor investido/recebido' },
  { v: 'resultado', t: 'Resultado' },
  { v: 'cotacao', t: 'Cotação' },
  { v: 'quantidade', t: 'Quantidade' },
];
const POSITION_SORT_OPTIONS: { v: PositionSortField; t: string }[] = [
  { v: 'custo', t: 'Valor investido' },
  { v: 'lucro', t: 'Resultado' },
  { v: 'cotacao', t: 'Cotação' },
  { v: 'saldo', t: 'Quantidade' },
  { v: 'ativo', t: 'Ativo' },
];

// vazios ficam sempre no fim, qualquer que seja a direção
function compare(a: number | string | null, b: number | string | null, dir: Dir): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  const r = a < b ? -1 : a > b ? 1 : 0;
  return dir === 'asc' ? r : -r;
}

/**
 * Filtros e ordenação da aba Cripto. Ativo e plataforma valem para posições e
 * lançamentos; o período só para os lançamentos; cada seção tem a sua ordem.
 */
export function useWalletList(transactions: Transaction[], positions: Position[], result: Map<string, number>) {
  const [filter, setFiltro] = useState<WalletFilter>(EMPTY_FILTER);
  // A busca vale só para os lançamentos.
  const [search, setSearch] = useState('');
  const [visibleTransactions, setVisiveisL] = useState(TRANSACTIONS_PAGE_SIZE);
  const [transactionOrder, setOrdemL] = useState<{ field: TransactionSortField; dir: Dir }>({ field: 'data', dir: 'desc' });
  const [positionOrder, setOrdemP] = useState<{ field: PositionSortField; dir: Dir }>({ field: 'custo', dir: 'desc' });
  // Qual seção o diálogo de filtros e o botão Ordem estão editando.
  const [sortSection, setSecaoOrdem] = useState<SortSection>('posicoes');

  // Filtro ou ordenação novos voltam para o primeiro bloco da lista.
  useEffect(() => {
    setVisiveisL(TRANSACTIONS_PAGE_SIZE);
  }, [filter, search, transactionOrder]);

  const assets = useMemo(() => [...new Set(transactions.map((l) => l.simbolo))].sort(), [transactions]);
  const platforms = useMemo(() => [...new Set(transactions.map((l) => l.plataforma))].sort(), [transactions]);

  const matchesAssetPlatform = (s: string, p: string) => (!filter.asset || s === filter.asset) && (!filter.platform || p === filter.platform);
  const filterCount = [filter.asset, filter.platform, filter.de, filter.until].filter(Boolean).length;

  // lista de lançamentos: o período vale só aqui
  const list = useMemo(() => {
    const itemKey = (l: Transaction): number | string | null => {
      switch (transactionOrder.field) {
        case 'data': return l.data;
        case 'numero': return l.numero ?? null;
        case 'valor': return transactionTotal(l);
        case 'resultado': return isSale(l) ? (result.get(l.id) ?? null) : null;
        case 'cotacao': return l.cotacao;
        default: return l.quantidade;
      }
    };
    return transactions
      .filter((l) => matchesAssetPlatform(l.simbolo, l.plataforma) && (!filter.de || l.data >= filter.de) && (!filter.until || l.data <= filter.until))
      .filter((l) => matchesSearch(search, [l.nome, l.simbolo, l.plataforma, transactionLabel(l), l.conta]))
      .sort((a, b) =>
        compare(itemKey(a), itemKey(b), transactionOrder.dir) ||
        compare(a.data, b.data, 'desc') ||
        compare(a.numero ?? 0, b.numero ?? 0, 'desc'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, filter, search, transactionOrder, result]);

  const visibleList = useMemo(
    () => list.slice(0, visibleTransactions),
    [list, visibleTransactions],
  );

  const filteredPositions = useMemo(
    () => positions.filter((p) => matchesAssetPlatform(p.symbol, p.platform)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [positions, filter]
  );
  const openPositions = useMemo(() => {
    const itemKey = (p: Position): number | string | null =>
      positionOrder.field === 'custo' ? p.cost
        : positionOrder.field === 'lucro' ? p.profit
        : positionOrder.field === 'cotacao' ? p.quote
        : positionOrder.field === 'saldo' ? p.balance
        : p.symbol;
    return filteredPositions.filter((p) => Math.abs(p.balance) > EPS).sort((a, b) => compare(itemKey(a), itemKey(b), positionOrder.dir));
  }, [filteredPositions, positionOrder]);

  const withoutQuote = openPositions.length - openPositions.filter((p) => p.currentValue != null).length;
  const sortOptions = sortSection === 'lancamentos' ? TRANSACTION_SORT_OPTIONS : POSITION_SORT_OPTIONS;
  const currentOrder = sortSection === 'lancamentos' ? transactionOrder : positionOrder;
  function changeSortField(field: string) {
    if (sortSection === 'lancamentos') setOrdemL((o) => ({ ...o, field: field as TransactionSortField }));
    else setOrdemP((o) => ({ ...o, field: field as PositionSortField }));
  }
  function changeDirection(dir: Dir) {
    if (sortSection === 'lancamentos') setOrdemL((o) => ({ ...o, dir }));
    else setOrdemP((o) => ({ ...o, dir }));
  }

  return {
    filter, setFiltro, search, setSearch, filterCount, ativos: assets, platforms,
    list, visibleList, hasMore: list.length > visibleTransactions, loadMore: () => setVisiveisL((n) => n + TRANSACTIONS_PAGE_SIZE),
    openPositions, withoutQuote,
    sortSection, setSecaoOrdem, sortOptions, currentOrder, changeSortField, changeDirection,
  };
}
