'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { InfoCircleLinear, MoneyBagLinear, PenLinear, RefreshLinear } from 'solar-icon-set';
import type { Quote, Transaction } from '@/lib/wallet';
import { fetchQuotes, fetchTransactions } from '@/lib/transactions-data';
import { calculateWallet, isPlatformTransfer } from '@/lib/wallet';
import { saveCache, readCache } from '@/lib/cache';
import { useSession } from '@/lib/useSession';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Button } from '@/components/base/buttons/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { TransactionData, PositionData } from '@/components/details/Details';
import { AssetTip } from '@/components/details/AssetTip';
import { TransactionRelated, PositionRelated } from '@/components/details/Related';
import { InsightsLancamento, InsightsPosicao } from '@/components/details/Insights';
import { fetchSavedAnalysis, type MarketAnalysis } from '@/lib/analysis';
import { withReturn, returnDestination } from '@/lib/return-to';

function Content() {
  const router = useRouter();
  const params = useSearchParams();
  const ready = useSession();
  const returnTo = returnDestination(params.get('from'), '/wallet?tab=crypto');
  const kind = params.get('type');
  const id = params.get('id') ?? '';
  const symbol = (params.get('symbol') ?? '').toUpperCase();
  const platform = params.get('platform') ?? '';

  const [transactions, setLancs] = useState<Transaction[]>(() => readCache()?.transactions ?? []);
  const [quotes, setCots] = useState<Quote[]>(() => readCache()?.quotes ?? []);
  const [loading, setCarregando] = useState(() => !readCache());
  const [error, setErro] = useState('');
  const [attempt, setTentativa] = useState(0);
  const [analysis, setAnalise] = useState<MarketAnalysis | null>(null);
  const [analysisLoading, setAnaliseCarregando] = useState(true);

  useEffect(() => {
    if (!ready) return;
    const cache = readCache();
    if (cache) {
      setLancs(cache.transactions);
      setCots(cache.quotes);
      setCarregando(false);
      return;
    }
    let alive = true;
    setCarregando(true);
    setErro('');
    Promise.all([fetchTransactions(), fetchQuotes()])
      .then(([newTransactions, newQuotes]) => {
        if (!alive) return;
        saveCache(newTransactions, newQuotes);
        setLancs(newTransactions);
        setCots(newQuotes);
      })
      .catch((e: Error) => { if (alive) setErro(e.message); })
      .finally(() => { if (alive) setCarregando(false); });
    return () => { alive = false; };
  }, [ready, attempt]);

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    setAnaliseCarregando(true);
    fetchSavedAnalysis()
      .then((newItem) => { if (alive) setAnalise(newItem); })
      .catch(() => { if (alive) setAnalise(null); })
      .finally(() => { if (alive) setAnaliseCarregando(false); });
    return () => { alive = false; };
  }, [ready, attempt]);

  const wallet = useMemo(() => calculateWallet(transactions, quotes), [transactions, quotes]);
  const transaction = kind === 'transaction' ? transactions.find((l) => l.id === id) ?? null : null;
  const positionItem = kind === 'position'
    ? wallet.positions.find((p) => p.symbol.toUpperCase() === symbol && p.platform === platform) ?? null
    : null;
  const netWorth = wallet.positions.reduce((s, p) => s + (p.currentValue ?? 0), 0);
  const transactionPosition = transaction
    ? wallet.positions.find(
      (p) => p.symbol === transaction.simbolo && p.platform === transaction.plataforma,
    ) ?? null
    : null;
  const detailSymbol = (transaction?.simbolo ?? positionItem?.symbol ?? '').toUpperCase();
  const assetAnalysis = detailSymbol
    ? analysis?.ativos.find((a) => a.simbolo.toUpperCase() === detailSymbol) ?? null
    : null;

  if (!ready || loading) {
    return (
      <div className='mx-auto w-full max-w-3xl pb-8'>
        <Skeleton className='mb-5 h-8 w-40' />
        <Surface className='space-y-4 p-5 lg:p-6' aria-busy>
          <Skeleton className='h-12 w-56' />
          <Skeleton className='h-48 w-full rounded-2xl' />
        </Surface>
      </div>
    );
  }

  const title = transaction
    ? `Lançamento #${transaction.numero ?? '-'}`
    : positionItem
      ? `${positionItem.symbol} · ${positionItem.platform}`
      : 'Detalhes';
  const subtitle = transaction
    ? `${transaction.simbolo} · ${transaction.plataforma}`
    : positionItem
      ? positionItem.name
      : 'Detalhes completos';

  return (
    <div className='mx-auto w-full max-w-3xl pb-8'>
      <PageHeader
        title={title}
        subtitle={subtitle}
        back
        onBack={() => router.push(returnTo)}
      />

      {error ? (
        <EmptyState
          icon={RefreshLinear}
          title='Não consegui carregar os detalhes'
          description='Verifique sua conexão e tente de novo.'
        >
          <Button variant='secondary' onClick={() => setTentativa((n) => n + 1)} leadingIcon={RefreshLinear}>
            Tentar de novo
          </Button>
        </EmptyState>
      ) : !transaction && !positionItem ? (
        <EmptyState
          icon={InfoCircleLinear}
          title='Detalhes não encontrados'
          description='Esse item pode ter sido removido ou o link está incompleto.'
        >
          <Button variant='secondary' onClick={() => router.push(returnTo)}>Voltar à carteira</Button>
        </EmptyState>
      ) : (
        <>
          <Surface className='p-5 lg:p-6'>
            {transaction ? (
              <>
                <TransactionData
                  transaction={transaction}
                  result={wallet.result.get(transaction.id) ?? null}
                  fullPage
                />
                {isPlatformTransfer(transaction) ? null : (
                  <Button
                    className='mt-6 w-full'
                    leadingIcon={PenLinear}
                    onClick={() => router.push(withReturn('/edit/' + transaction.id, returnTo))}
                  >
                    Editar lançamento
                  </Button>
                )}
              </>
            ) : positionItem ? (
              <>
                <PositionData positionItem={positionItem} netWorth={netWorth} fullPage />
                <Button
                  className='mt-6 w-full'
                  leadingIcon={MoneyBagLinear}
                  onClick={() => {
                    const q = new URLSearchParams({ type: 'sale', symbol: positionItem.symbol, platform: positionItem.platform, from: returnTo, tab: 'crypto' });
                    router.push('/new?' + q.toString());
                  }}
                >
                  Vender
                </Button>
              </>
            ) : null}
          </Surface>

          {detailSymbol ? (
            <Surface className='mt-4 p-5 lg:p-6'>
              <AssetTip
                asset={assetAnalysis}
                generatedAt={analysis?.geradoEm ?? null}
                loading={analysisLoading}
                onOpen={() => router.push('/analysis')}
              />
            </Surface>
          ) : null}

          <Surface className='mt-4 p-5 lg:p-6'>
            {transaction ? (
              <InsightsLancamento
                transaction={transaction}
                transactions={transactions}
                positionItem={transactionPosition}
              />
            ) : positionItem ? (
              <InsightsPosicao positionItem={positionItem} transactions={transactions} netWorth={netWorth} />
            ) : null}
          </Surface>

          <Surface className='mt-4 p-5 lg:p-6'>
            {transaction ? (
              <TransactionRelated
                transaction={transaction}
                transactions={transactions}
                positionItem={transactionPosition}
                de={returnTo}
              />
            ) : positionItem ? (
              <PositionRelated positionItem={positionItem} transactions={transactions} de={returnTo} />
            ) : null}
          </Surface>
        </>
      )}
    </div>
  );
}

export default function DetailsPage() {
  return (
    <Suspense fallback={<div className='mx-auto w-full max-w-3xl pb-8'><Skeleton className='h-64 w-full rounded-3xl' /></div>}>
      <Content />
    </Suspense>
  );
}
