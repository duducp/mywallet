import type { FinancialEntry } from '@/lib/finance';
import type { PontoPatrimonio } from '@/lib/historico-carteira';

// Patrimônio total = valor de mercado das criptos + saldo de dinheiro.
// O dinheiro vem de `financial_entries` (entradas − saídas, acumulado), na
// mesma moeda do app (BRL). Nada aqui inventa dado: sem movimentação o caixa é
// zero.

export type PatrimonioResumo = { crypto: number; cash: number; total: number };

export function resumoPatrimonio(crypto: number, entries: FinancialEntry[]): PatrimonioResumo {
  let cash = 0;
  for (const entry of entries) {
    cash += entry.type === 'income' ? entry.amount : -entry.amount;
  }
  return { crypto, cash, total: crypto + cash };
}

/** Data UTC (AAAA-MM-DD) de um timestamp, igual à série de preços. */
function diaUTC(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

/**
 * Soma o saldo de dinheiro acumulado até o dia de cada ponto do gráfico.
 * As movimentações têm só data, então o saldo muda em degraus diários — o
 * recorte de 24h não ganha granularidade horária para o caixa.
 */
export function montarSerieTotal({
  pontos,
  entries,
}: {
  pontos: PontoPatrimonio[];
  entries: FinancialEntry[];
}): PontoPatrimonio[] {
  if (!pontos.length || !entries.length) return pontos;

  const ordenadas = [...entries].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
  let cursor = 0;
  let saldo = 0;

  return pontos.map((ponto) => {
    const dia = diaUTC(ponto.t);
    while (cursor < ordenadas.length && ordenadas[cursor].occurred_on <= dia) {
      saldo += ordenadas[cursor].type === 'income' ? ordenadas[cursor].amount : -ordenadas[cursor].amount;
      cursor++;
    }
    return { t: ponto.t, valor: ponto.valor + saldo };
  });
}

/**
 * Quanto do patrimônio total a série consegue representar. O dinheiro sempre
 * entra; a cripto só entra na parte coberta pelas séries de preço.
 */
export function coberturaTotal({
  coberturaCripto,
  crypto,
  cash,
}: {
  coberturaCripto: number;
  crypto: number;
  cash: number;
}): number {
  const total = crypto + cash;
  if (!(total > 0)) return 0;
  const coberto = coberturaCripto * crypto + cash;
  return Math.min(1, Math.max(0, coberto / total));
}
