'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AddCircleLinear, BellOffLinear, GraphUpLinear, RefreshLinear } from 'solar-icon-set';
import { EPS, walletSummary } from '@/lib/wallet';
import { IconButton } from '@/components/ui/icon-button';
import TickerPrecos from '@/components/home/PriceTicker';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton, SkeletonRows } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { WalletLoadError } from '@/components/wallet/wallet-load-error';
import { useShell } from '@/components/shell/shell-context';
import { NetWorthCard } from '@/components/wallet/NetWorthCard';
import { AssistantTips } from '@/components/wallet/AssistantTips';
import { usePriceAlerts } from '@/components/home/use-price-alerts';
import { PricesDialog } from '@/components/home/PricesDialog';
import { AnalysisDialog } from '@/components/home/AnalysisDialog';
import { FinanceOverview } from '@/components/home/FinanceOverview';
import { CryptoOverview } from '@/components/home/CryptoOverview';
import { useWalletData } from '@/lib/use-wallet';
import { useFinancialEntries } from '@/lib/use-finance';
import { cashBalance } from '@/lib/finance';
import { change24h } from '@/lib/wallet-history';
import { useSavedAnalysis } from '@/components/home/use-saved-analysis';
import { FEATURED, useFeaturedPrices } from '@/components/home/use-featured-prices';
import { isToday, fmtDayMonth, fmtTime } from '@/lib/format';

// Versão compacta: só a hora quando é de hoje, senão data + hora.
function shortUpdatedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const time = fmtTime(d);
  return isToday(d) ? `às ${time}` : `${fmtDayMonth(d)} ${time}`;
}

export default function HomeScreen() {
  const router = useRouter();
  const { openChat, name, assistantOpen } = useShell();
  const { transactions, quotes, posicoes: positions, updatedAt, assetIds, series7d, loading, loadError, version, load } = useWalletData();
  const { entries: moneyEntries, loading: financeLoading } = useFinancialEntries({ silent: true });
  const [visible, setVisivel] = useState(true);
  const { analysis, newItem: newAnalysis, loading: analysisLoading, dismissNew } = useSavedAnalysis();
  const [analysisModalOpen, setModalAnaliseAberto] = useState(false);
  const featuredPrices = useFeaturedPrices(version);

  const alerts = usePriceAlerts({
    transactions,
    quotes,
    version,
    visible,
    blocked: analysisModalOpen || assistantOpen,
  });

  const firstName = name.trim().split(/\s+/)[0] ?? '';

  // Mantém o histórico de preços alinhado com a visibilidade da aba.
  useEffect(() => {
    const onChanged = () => setVisivel(document.visibilityState === 'visible');
    onChanged();
    document.addEventListener('visibilitychange', onChanged);
    return () => document.removeEventListener('visibilitychange', onChanged);
  }, []);

  useEffect(() => {
    if (!newAnalysis || analysisModalOpen || assistantOpen) return;
    if (!visible || alerts.modalAberto) return;
    setModalAnaliseAberto(true);
  }, [newAnalysis, analysisModalOpen, visible, alerts.modalAberto, assistantOpen]);

  function closeNewAnalysis() {
    setModalAnaliseAberto(false);
    dismissNew();
  }

  // Deixa as telas mais usadas pré-carregadas para a navegação parecer instantânea.
  useEffect(() => {
    router.prefetch('/new');
    router.prefetch('/wallet');
    router.prefetch('/wallet?tab=crypto');
    router.prefetch('/analysis');
    router.prefetch('/account');
  }, [router]);

  const ticker = useMemo(() => {
    const seen = new Set<string>();
    const items: { symbol: string; price: number; variation: number | null }[] = [];
    for (const p of positions) {
      if (p.balance <= EPS || p.quote == null || seen.has(p.symbol)) continue;
      seen.add(p.symbol);
      items.push({
        symbol: p.symbol,
        price: p.quote,
        // Variação de mercado 24h (a mesma para qualquer pessoa), não o
        // resultado da posição do usuário.
        variation: change24h(series7d.get(p.symbol.toUpperCase())),
      });
    }
    for (const s of FEATURED) {
      if (seen.has(s)) continue;
      const highlight = featuredPrices[s];
      if (highlight == null) continue;
      seen.add(s);
      items.push({ symbol: s, price: highlight.price, variation: highlight.variation });
    }
    return items;
  }, [positions, featuredPrices, series7d]);

  const summary = walletSummary(positions);
  const realized = positions.reduce((s, p) => s + p.realized, 0);
  const noData = loadError && transactions.length === 0;
  const hasBalance = positions.some((p) => Math.abs(p.balance) > EPS);
  // Saldo acumulado de dinheiro: entra no patrimônio total e no card do mês.
  // Dinheiro disponível nas contas; a caixinha é somada (ou não) no card.
  const money = useMemo(() => cashBalance(moneyEntries), [moneyEntries]);
  const noFinanceData = !financeLoading && moneyEntries.length === 0;

  return (
    <div className='pb-4'>
      <PageHeader
        title={firstName ? `Olá, ${firstName}` : 'Olá'}
        subtitle='Veja como está sua carteira hoje'
        actions={alerts.atualizacoes.length || alerts.silencioAte > Date.now() ? (
          <div className='flex items-center gap-2'>
            {alerts.atualizacoes.length ? (
              <IconButton
                icon={GraphUpLinear}
                label={alerts.atualizacoes.length > 1 ? `Ver últimas alterações de preço (${alerts.atualizacoes.length})` : 'Ver última alteração de preço'}
                onClick={alerts.abrirResumo}
                dimension={18}
              />
            ) : null}
            {alerts.silencioAte > Date.now() ? (
              <IconButton
                icon={BellOffLinear}
                label={`Alertas silenciados até ${fmtTime(alerts.silencioAte)}. Reativar`}
                onClick={alerts.reativar}
                dimension={18}
              />
            ) : null}
          </div>
        ) : null}
      />

      <TickerPrecos items={ticker} />

      {updatedAt ? (
        <p
          className='-mt-2 mb-4 flex items-center justify-end gap-1.5 text-caption-1-regular text-text-tertiary'
          title={new Date(updatedAt).toLocaleString('pt-BR')}
        >
          <RefreshLinear size={12} className='shrink-0' aria-hidden />
          <span className='tabular-nums'>Atualizado {shortUpdatedAt(updatedAt)}</span>
        </p>
      ) : null}

      {loadError && transactions.length === 0 && noFinanceData ? (
        <WalletLoadError onRetry={() => load(true)} />
      ) : loading ? (
        <div className='space-y-3' aria-busy>
          <Skeleton className='h-56 w-full rounded-3xl' />
          <SkeletonRows rows={5} />
        </div>
      ) : transactions.length === 0 && noFinanceData ? (
        <EmptyState
          icon={AddCircleLinear}
          title='Sua carteira começa aqui'
          description='Registre sua primeira compra ou peça ajuda ao assistente para começar.'
        >
          <Button onClick={() => router.push('/new')} leadingIcon={AddCircleLinear}>Novo lançamento</Button>
          <Button variant='secondary' onClick={openChat}>Falar com o assistente</Button>
        </EmptyState>
      ) : (
        <>
          <NetWorthCard
            transactions={transactions}
            quotes={quotes}
            ids={assetIds}
            current={summary.atual}
            money={money}
            entries={moneyEntries}
            invested={summary.invested}
            realized={realized}
            unrealized={summary.naoReal}
            unrealizedPct={summary.pct}
            noData={noData}
            loading={loading}
          />

          <FinanceOverview entries={moneyEntries} loading={financeLoading} />

          {transactions.length > 0 ? (
            <CryptoOverview
              assets={positions.filter((p) => p.balance > EPS).length}
              current={summary.atual}
              invested={summary.invested}
              unrealized={summary.naoReal}
              pct={summary.pct}
            />
          ) : null}

          {hasBalance || analysis?.dinheiro ? (
            <AssistantTips
              analysis={analysis}
              loading={analysisLoading}
              positions={positions}
              onOpen={() => router.push('/analysis')}
            />
          ) : null}
        </>
      )}

      <PricesDialog alerts={alerts} />

      <AnalysisDialog
        isOpen={analysisModalOpen && !!newAnalysis && !alerts.modalAberto}
        analysis={newAnalysis}
        onClose={closeNewAnalysis}
        onViewAnalysis={() => { closeNewAnalysis(); router.push('/analysis'); }}
      />
    </div>
  );
}
