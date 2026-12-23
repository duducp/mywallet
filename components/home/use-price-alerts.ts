'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Quote, Transaction } from '@/lib/wallet';
import { calculateWallet, EPS, walletSummary } from '@/lib/wallet';
import { COINS } from '@/lib/util';
import {
  readAlertMode,
  pricesMuted,
  unmutePrices,
  mutePrices,
  mutedUntil,
} from '@/lib/price-alerts';
import {
  savePriceHistory,
  readPriceHistory,
  PRICE_HISTORY_LIMIT,
  type PriceChange,
  type PriceSummary,
} from '@/lib/price-history';
import { useToast } from '@/components/ui/toast';
import { useValues } from '@/lib/privacy';

type Options = {
  transactions: Transaction[];
  quotes: Quote[];
  version: number;
  visible: boolean;
  blocked: boolean;
};

export function usePriceAlerts({ transactions, quotes, version, visible, blocked }: Options) {
  const { show } = useToast();
  const v = useValues();
  const brlRef = useRef(v.marketBrl);
  useEffect(() => { brlRef.current = v.marketBrl; }, [v]);

  const [updates, setAtualizacoes] = useState<PriceSummary[]>([]);
  const [updateIndex, setIndiceAtualizacao] = useState(0);
  const [modalOpen, setModalAberto] = useState(false);
  const [showAllAssets, setMostrarTodosAtivos] = useState(false);
  const [muteUntil, setSilencioAte] = useState(0);

  const updatesRef = useRef<PriceSummary[]>([]);
  const modalOpenRef = useRef(false);
  const lastSeenSummaryRef = useRef<number | null>(null);
  const previousRef = useRef<{ transactions: Transaction[]; quotes: Quote[] } | null>(null);
  const lastVersionRef = useRef(0);

  const openSummary = useCallback(() => {
    const lastItem = updatesRef.current[updatesRef.current.length - 1];
    if (!lastItem) return;
    lastSeenSummaryRef.current = lastItem.quando;
    modalOpenRef.current = true;
    setIndiceAtualizacao(updatesRef.current.length - 1);
    setModalAberto(true);
  }, []);

  // Preferências e histórico salvos.
  useEffect(() => {
    setSilencioAte(mutedUntil());
    const history = readPriceHistory();
    if (!history.length) return;
    lastSeenSummaryRef.current = history[history.length - 1]?.quando ?? null;
    updatesRef.current = history;
    setAtualizacoes(history);
    setIndiceAtualizacao(history.length - 1);
  }, []);

  // Compara apenas cargas novas: `versao` evita alertar na primeira carga.
  useEffect(() => {
    // Contrato de `useWalletData`: `lancs`, `cots` e `versao` chegam no
    // mesmo commit. Sem isso, o snapshot anterior poderia ficar defasado.
    if (version === lastVersionRef.current) return;
    lastVersionRef.current = version;
    const before = previousRef.current;
    previousRef.current = { transactions, quotes };
    if (!before) return;

    const oldest = new Map(before.quotes.map((x) => [x.simbolo.toUpperCase(), x.cotacao]));
    const { positions: positionsBefore } = calculateWallet(before.transactions, before.quotes);
    const { positions: positionsAfter } = calculateWallet(transactions, quotes);
    const balanceBy = new Map<string, number>();
    for (const p of positionsAfter) {
      const s = p.symbol.toUpperCase();
      balanceBy.set(s, (balanceBy.get(s) ?? 0) + p.balance);
    }

    const names = new Map(transactions.map((l) => [l.simbolo.toUpperCase(), l.nome]));
    const changes: PriceChange[] = [];
    for (const quote of quotes) {
      const symbol = quote.simbolo.toUpperCase();
      const ant = oldest.get(symbol);
      if (ant == null || Math.abs(ant - quote.cotacao) < 1e-9) continue;
      const balance = balanceBy.get(symbol) ?? 0;
      if (Math.abs(balance) <= EPS) continue;
      changes.push({
        simbolo: symbol,
        nome: names.get(symbol) ?? COINS[symbol]?.name ?? symbol,
        anterior: ant,
        novo: quote.cotacao,
        variacao: ant > 0 ? ((quote.cotacao - ant) / ant) * 100 : 0,
        saldo: balance,
        impacto: (quote.cotacao - ant) * balance,
      });
    }
    changes.sort((a, b) => Math.abs(b.impacto) - Math.abs(a.impacto));
    if (!changes.length) return;

    const summary: PriceSummary = {
      mudancas: changes,
      antes: walletSummary(positionsBefore),
      depois: walletSummary(positionsAfter),
      quando: Date.now(),
    };
    const lastItem = updatesRef.current[updatesRef.current.length - 1];
    const repeated = lastItem != null
      && lastItem.depois.atual === summary.depois.atual
      && lastItem.mudancas.length === summary.mudancas.length
      && lastItem.mudancas.every((m, i) => m.simbolo === summary.mudancas[i].simbolo && m.novo === summary.mudancas[i].novo);
    if (repeated) return;

    const list = [...updatesRef.current, summary].slice(-PRICE_HISTORY_LIMIT);
    updatesRef.current = list;
    setAtualizacoes(list);
    savePriceHistory(list);
    setIndiceAtualizacao(list.length - 1);

    const mode = readAlertMode();
    // Desativado: sem aviso, mas o resumo entra no histórico (o gráfico no
    // cabeçalho continua abrindo) e as cotações seguem atualizando.
    if (mode === 'off') {
      lastSeenSummaryRef.current = summary.quando;
      return;
    }
    if (pricesMuted()) {
      lastSeenSummaryRef.current = summary.quando;
      return;
    }
    // Assistente (ou outro modal) aberto: guarda a atualização e deixa o efeito
    // de liberação avisar quando a tela voltar a ficar livre.
    if (blocked) return;

    if (mode === 'toast') {
      lastSeenSummaryRef.current = summary.quando;
      const first = summary.mudancas[0];
      const text = summary.mudancas.length === 1 && first
        ? `Preços atualizados: ${first.simbolo} agora ${brlRef.current(first.novo)}`
        : `Preços atualizados: ${summary.mudancas.length} ativos`;
      show(text, 'info', { duration: 60_000, action: { label: 'Ver', onClick: openSummary } });
    } else {
      const canOpen = document.visibilityState === 'visible'
        && (!document.querySelector('[role="dialog"]') || modalOpenRef.current);
      if (canOpen) {
        lastSeenSummaryRef.current = summary.quando;
        modalOpenRef.current = true;
        setModalAberto(true);
      }
    }
  }, [version, transactions, quotes, show, openSummary, blocked]);

  // Libera o resumo quando a aba volta a ficar visível e não há outro diálogo.
  // Lê os refs para o snapshot atômico; os estados ficam nas deps apenas como
  // gatilho de reexecução.
  useEffect(() => {
    if (!visible || blocked) return;
    const list = updatesRef.current;
    if (!list.length) return;
    const lastItem = list[list.length - 1];
    if (!lastItem || lastItem.quando === lastSeenSummaryRef.current) return;
    const mode = readAlertMode();
    if (mode === 'off') {
      lastSeenSummaryRef.current = lastItem.quando;
      return;
    }
    if (pricesMuted()) return;

    if (mode === 'toast') {
      lastSeenSummaryRef.current = lastItem.quando;
      const first = lastItem.mudancas[0];
      const text = lastItem.mudancas.length === 1 && first
        ? `Preços atualizados: ${first.simbolo} agora ${brlRef.current(first.novo)}`
        : `Preços atualizados: ${lastItem.mudancas.length} ativos`;
      show(text, 'info', { duration: 60_000, action: { label: 'Ver', onClick: openSummary } });
      return;
    }

    if (modalOpenRef.current) return;
    lastSeenSummaryRef.current = lastItem.quando;
    modalOpenRef.current = true;
    setIndiceAtualizacao(list.length - 1);
    setModalAberto(true);
  }, [updates, visible, blocked, modalOpen, show, openSummary]);

  useEffect(() => { setMostrarTodosAtivos(false); }, [updateIndex]);

  function closeSummary() {
    modalOpenRef.current = false;
    setModalAberto(false);
    setMostrarTodosAtivos(false);
  }

  function reactivate() {
    unmutePrices();
    setSilencioAte(0);
    show('Alertas de preço reativados.', 'info');
  }

  function mute(ms: number, label: string) {
    mutePrices(ms);
    setSilencioAte(Date.now() + ms);
    closeSummary();
    show(`Alertas de preço silenciados por ${label}.`, 'info', {
      action: { label: 'Reativar', onClick: reactivate },
    });
  }

  const currentSummary = updates[updateIndex] ?? null;
  const updateDelta = currentSummary ? currentSummary.depois.atual - currentSummary.antes.atual : 0;
  const updatePct = currentSummary && currentSummary.antes.atual > 0
    ? (updateDelta / currentSummary.antes.atual) * 100
    : 0;
  const hasMoreAssets = (currentSummary?.mudancas.length ?? 0) > 5;
  const visibleChanges = currentSummary
    ? (showAllAssets && hasMoreAssets ? currentSummary.mudancas : currentSummary.mudancas.slice(0, 5))
    : [];

  return {
    atualizacoes: updates,
    indiceAtualizacao: updateIndex,
    resumoAtual: currentSummary,
    deltaAtualizacao: updateDelta,
    pctAtualizacao: updatePct,
    temMaisAtivos: hasMoreAssets,
    mudancasVisiveis: visibleChanges,
    modalAberto: modalOpen,
    abrirResumo: openSummary,
    fecharResumo: closeSummary,
    mostrarTodosAtivos: showAllAssets,
    alternarTodos: () => setMostrarTodosAtivos((current) => !current),
    irPara: (position: number) => setIndiceAtualizacao(Math.max(0, Math.min(updates.length - 1, position))),
    silencioAte: muteUntil,
    silenciar: mute,
    reativar: reactivate,
  };
}

export type PriceAlerts = ReturnType<typeof usePriceAlerts>;
