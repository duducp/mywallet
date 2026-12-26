'use client';

import Link from 'next/link';
import { AltArrowRightLinear, MoneyBagLinear, WalletLinear } from 'solar-icon-set';
import type { Transaction } from '@/lib/wallet';
import { transactionTotal, type Position } from '@/lib/wallet';
import { transactionBadge, transactionLabel } from '@/lib/transaction';
import { fmtDate } from '@/lib/format';
import { MaskedValue } from '@/components/ui/masked-value';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import { AccentIcon } from '@/components/ui/accent-icon';

function transactionHref(id: string, de?: string) {
  const params = new URLSearchParams({ type: 'transaction', id });
  if (de) params.set('from', de);
  return `/details?${params.toString()}`;
}

function positionHref(symbol: string, platform: string, de?: string) {
  const params = new URLSearchParams({ type: 'position', symbol: symbol, platform: platform });
  if (de) params.set('from', de);
  return `/details?${params.toString()}`;
}

function mostRecent(transactions: Transaction[]) {
  return [...transactions].sort((a, b) => {
    if (a.data !== b.data) return a.data < b.data ? 1 : -1;
    return a.created_at < b.created_at ? 1 : -1;
  });
}

function TransactionRow({ transaction, de }: { transaction: Transaction; de?: string }) {
  return (
    <Link
      href={transactionHref(transaction.id, de)}
      className='flex items-center justify-between gap-3 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2.5 outline-none transition-colors hover:bg-background-tertiary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring'
    >
      <span className='flex min-w-0 items-center gap-2.5'>
        <Badge className={transactionBadge(transaction)}>
          {transactionLabel(transaction)}
        </Badge>
        <span className='min-w-0'>
          <span className='block truncate text-body-2-medium text-text-primary'>
            #{transaction.numero ?? '-'} · {fmtDate(transaction.data)}
          </span>
          <span className='block text-caption-1-regular text-text-tertiary'>
            <MaskedValue kind='qtd' value={transaction.quantidade} /> {transaction.simbolo}
          </span>
        </span>
      </span>
      <span className='flex shrink-0 items-center gap-2'>
        <span className='text-body-2-medium tabular-nums text-text-primary'>
          <MaskedValue kind='brl' value={transactionTotal(transaction)} />
        </span>
        <AltArrowRightLinear size={16} className='text-text-tertiary' aria-hidden />
      </span>
    </Link>
  );
}

function TransactionList({ transactions, empty, de }: { transactions: Transaction[]; empty: string; de?: string }) {
  if (!transactions.length) {
    return <p className='text-body-2-regular text-text-tertiary'>{empty}</p>;
  }
  return (
    <div className='flex flex-col gap-2'>
      {transactions.map((l) => <TransactionRow key={l.id} transaction={l} de={de} />)}
    </div>
  );
}

export function TransactionRelated({ transaction, transactions, positionItem, de }: {
  transaction: Transaction;
  transactions: Transaction[];
  positionItem: Position | null;
  de?: string;
}) {
  const related = mostRecent(
    transactions.filter((l) =>
      l.id !== transaction.id
      && l.simbolo === transaction.simbolo
      && l.plataforma === transaction.plataforma,
    ),
  ).slice(0, 6);

  return (
    <>
      <h2 className='text-title-3-semibold text-text-primary'>Relacionados</h2>

      {positionItem ? (
        <Link
          href={positionHref(positionItem.symbol, positionItem.platform, de)}
          className='mt-3 flex items-center justify-between gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-3.5 outline-none transition-colors hover:bg-background-tertiary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring'
        >
          <span className='flex min-w-0 items-center gap-2.5'>
            <AccentIcon dimension={10}>
              <WalletLinear size={18} aria-hidden />
            </AccentIcon>
            <span className='min-w-0'>
              <span className='block truncate text-body-medium text-text-primary'>
                Posição em {positionItem.symbol}
              </span>
              <span className='block truncate text-caption-1-regular text-text-tertiary'>
                Saldo <MaskedValue kind='qtd' value={positionItem.balance} /> · {positionItem.platform}
              </span>
            </span>
          </span>
          <span className='flex shrink-0 items-center gap-2'>
            <span className='text-body-2-medium tabular-nums text-text-primary'>
              {positionItem.currentValue != null ? <MaskedValue kind='brl' value={positionItem.currentValue} /> : '—'}
            </span>
            <AltArrowRightLinear size={16} className='text-text-tertiary' aria-hidden />
          </span>
        </Link>
      ) : null}

      <h3 className='mt-5 text-caption-1-semibold uppercase tracking-[0.06em] text-text-tertiary'>
        Outros lançamentos neste ativo e plataforma
      </h3>
      <div className='mt-2'>
        <TransactionList
          transactions={related}
          empty='Nenhum outro lançamento deste ativo nesta plataforma.'
          de={de}
        />
      </div>
    </>
  );
}

export function PositionRelated({ positionItem, transactions, de }: {
  positionItem: Position;
  transactions: Transaction[];
  de?: string;
}) {
  const related = mostRecent(
    transactions.filter((l) => l.simbolo === positionItem.symbol && l.plataforma === positionItem.platform),
  );
  const visibleItems = related.slice(0, 8);
  const remainingItems = related.length - visibleItems.length;

  return (
    <>
      <h2 className='text-title-3-semibold text-text-primary'>
        Lançamentos desta posição
      </h2>
      <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
        {related.length} {related.length === 1 ? 'lançamento' : 'lançamentos'} em {positionItem.symbol} · {positionItem.platform}
      </p>

      <div className='mt-3'>
        {visibleItems.length ? (
          <div className='flex flex-col gap-2'>
            {visibleItems.map((l) => <TransactionRow key={l.id} transaction={l} de={de} />)}
          </div>
        ) : (
          <EmptyState
            icon={MoneyBagLinear}
            title='Nenhum lançamento encontrado'
            description='Esta posição não tem lançamentos vinculados.'
          />
        )}
      </div>

      {remainingItems > 0 ? (
        <p className='mt-2 text-caption-1-regular text-text-tertiary'>
          Mostrando os 8 mais recentes. Os demais continuam disponíveis na carteira.
        </p>
      ) : null}
    </>
  );
}
