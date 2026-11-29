import { isCaixinha, type FinancialEntry } from '@/lib/finance';
import type { PontoPatrimonio } from '@/lib/historico-carteira';

// Patrimônio total = valor de mercado das criptos + saldo de dinheiro.
// O dinheiro vem de `financial_entries` (entradas − saídas, acumulado), na
// mesma moeda do app (BRL). Nada aqui inventa dado: sem movimentação o caixa é
// zero.

const DIA_MS = 86_400_000;

/**
 * Data local (AAAA-MM-DD) de um timestamp. As movimentações são gravadas no
 * calendário local, então o caixa é comparado por dia local — diferente dos
 * preços, que seguem o dia UTC da CoinGecko.
 */
function diaLocal(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Soma o caixa acumulado até o dia de cada amostra. */
function serieComCaixa(amostras: number[], entries: FinancialEntry[]): PontoPatrimonio[] {
  const ordenadas = [...entries].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
  let cursor = 0;
  let saldo = 0;

  return amostras.map((t) => {
    const dia = diaLocal(t);
    while (cursor < ordenadas.length && ordenadas[cursor].occurred_on <= dia) {
      const e = ordenadas[cursor];
      // Transferência sai de uma conta e entra em outra: o caixa total não muda.
      // Caixinha fica fora do patrimônio por escolha: o valor é mostrado à parte.
      if (isCaixinha(e)) {
        cursor++;
        continue;
      }
      if (e.type === 'income') saldo += e.amount;
      else if (e.type === 'expense') saldo -= e.amount;
      cursor++;
    }
    return { t, valor: saldo };
  });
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

  const caixa = serieComCaixa(pontos.map((p) => p.t), entries);
  return pontos.map((ponto, i) => ({ t: ponto.t, valor: ponto.valor + caixa[i].valor }));
}

/**
 * Série diária só de dinheiro, para quem ainda não tem série de cripto (ou só
 * tem dinheiro). O gráfico deixa de ficar vazio quando existe histórico de
 * caixa.
 */
export function montarSerieCaixa({
  entries,
  inicio,
  fim = Date.now(),
}: {
  entries: FinancialEntry[];
  inicio: number;
  fim?: number;
}): PontoPatrimonio[] {
  if (!entries.length) return [];

  const primeiro = entries.reduce(
    (menor, e) => (e.occurred_on < menor ? e.occurred_on : menor),
    entries[0].occurred_on,
  );
  const inicioMs = Math.max(inicio, Date.parse(`${primeiro}T00:00:00`));
  if (!(inicioMs < fim)) return [];

  const amostras: number[] = [];
  for (let t = inicioMs; t < fim; t += DIA_MS) amostras.push(t);
  amostras.push(fim);
  if (amostras.length < 2) return [];

  return serieComCaixa(amostras, entries);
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
