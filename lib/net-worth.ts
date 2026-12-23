import { isCaixinha, type FinancialEntry } from '@/lib/finance';
import type { NetWorthPoint } from '@/lib/wallet-history';
import { localDay } from '@/lib/format';

// Patrimônio total = valor de mercado das criptos + saldo de dinheiro.
// O dinheiro vem de `financial_entries` (entradas − saídas, acumulado), na
// mesma moeda do app (BRL). Nada aqui inventa dado: sem movimentação o caixa é
// zero.

const DAY_MS = 86_400_000;

/** Quais partes do patrimônio entram no total e no gráfico. */
export type NetWorthParts = { cripto: boolean; dinheiro: boolean; caixinha: boolean };

export const DEFAULT_PARTS: NetWorthParts = {
  cripto: true,
  dinheiro: true,
  caixinha: false,
};

/**
 * Saldo disponível e saldo da caixinha até o dia de cada amostra. A caixinha
 * também mexe no disponível (guardar tira, resgatar devolve); quem soma as
 * duas partes decide se ela entra no total.
 */
function cashSeriesData(samples: number[], entries: FinancialEntry[]) {
  const sorted = [...entries].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
  let cursor = 0;
  let availableBalance = 0;
  let piggyBank = 0;
  const available: number[] = [];
  const piggyBanks: number[] = [];

  for (const t of samples) {
    const day = localDay(t);
    while (cursor < sorted.length && sorted[cursor].occurred_on <= day) {
      const e = sorted[cursor];
      if (e.type === 'income') {
        availableBalance += e.amount;
        if (isCaixinha(e)) piggyBank -= e.amount;
      } else if (e.type === 'expense') {
        availableBalance -= e.amount;
        if (isCaixinha(e)) piggyBank += e.amount;
      }
      cursor++;
    }
    available.push(availableBalance);
    piggyBanks.push(piggyBank);
  }

  return { available, piggyBanks };
}

/** Amostras diárias a partir da primeira movimentação dentro da janela. */
function cashSamples(entries: FinancialEntry[], startsAt: number, end: number): number[] {
  if (!entries.length) return [];
  const first = entries.reduce(
    (smallest, e) => (e.occurred_on < smallest ? e.occurred_on : smallest),
    entries[0].occurred_on,
  );
  const startMs = Math.max(startsAt, Date.parse(`${first}T00:00:00`));
  if (!(startMs < end)) return [];
  const samples: number[] = [];
  for (let t = startMs; t < end; t += DAY_MS) samples.push(t);
  samples.push(end);
  return samples.length >= 2 ? samples : [];
}

/**
 * Série do patrimônio com as partes escolhidas. Sem série de cripto, usa o
 * histórico do caixa (disponível e/ou caixinha).
 */
export function buildTotalSeries({
  points,
  entries,
  startsAt = Date.now(),
  end = Date.now(),
  parts = DEFAULT_PARTS,
}: {
  points: NetWorthPoint[];
  entries: FinancialEntry[];
  startsAt?: number;
  end?: number;
  parts?: NetWorthParts;
}): NetWorthPoint[] {
  if (!parts.cripto && !parts.dinheiro && !parts.caixinha) return [];

  let samples: number[];
  let crypto: number[];
  if (points.length) {
    samples = points.map((p) => p.t);
    crypto = points.map((p) => p.value);
  } else if (parts.dinheiro || parts.caixinha) {
    samples = cashSamples(entries, startsAt, end);
    crypto = [];
  } else {
    return [];
  }
  if (samples.length < 2) return [];

  const cashSeries = cashSeriesData(samples, entries);
  return samples.map((t, i) => ({
    t,
    value:
      (parts.cripto ? (crypto[i] ?? 0) : 0) +
      (parts.dinheiro ? (cashSeries.available[i] ?? 0) : 0) +
      (parts.caixinha ? (cashSeries.piggyBanks[i] ?? 0) : 0),
  }));
}

/**
 * Quanto do patrimônio selecionado a série consegue representar. Dinheiro e
 * caixinha entram inteiros; a cripto só na parte coberta pelas séries de preço.
 */
export function consolidatedCoverage({
  cryptoCoverage,
  crypto,
  cash,
  piggyBank = 0,
  parts = DEFAULT_PARTS,
}: {
  cryptoCoverage: number;
  crypto: number;
  cash: number;
  piggyBank?: number;
  parts?: NetWorthParts;
}): number {
  const cripto = parts.cripto ? crypto : 0;
  const money = parts.dinheiro ? cash : 0;
  const saved = parts.caixinha ? piggyBank : 0;
  const total = cripto + money + saved;
  if (!(total > 0)) return 0;
  const covered = cryptoCoverage * cripto + money + saved;
  return Math.min(1, Math.max(0, covered / total));
}
