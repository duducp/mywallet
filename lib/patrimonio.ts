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

/** Quais partes do patrimônio entram no total e no gráfico. */
export type PatrimonioComponentes = { cripto: boolean; dinheiro: boolean; caixinha: boolean };

export const COMPONENTES_PADRAO: PatrimonioComponentes = {
  cripto: true,
  dinheiro: true,
  caixinha: false,
};

/**
 * Saldo disponível e saldo da caixinha até o dia de cada amostra. A caixinha
 * também mexe no disponível (guardar tira, resgatar devolve); quem soma as
 * duas partes decide se ela entra no total.
 */
function serieCaixa(amostras: number[], entries: FinancialEntry[]) {
  const ordenadas = [...entries].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
  let cursor = 0;
  let disponivel = 0;
  let caixinha = 0;
  const disponiveis: number[] = [];
  const caixinhas: number[] = [];

  for (const t of amostras) {
    const dia = diaLocal(t);
    while (cursor < ordenadas.length && ordenadas[cursor].occurred_on <= dia) {
      const e = ordenadas[cursor];
      if (e.type === 'income') {
        disponivel += e.amount;
        if (isCaixinha(e)) caixinha -= e.amount;
      } else if (e.type === 'expense') {
        disponivel -= e.amount;
        if (isCaixinha(e)) caixinha += e.amount;
      }
      cursor++;
    }
    disponiveis.push(disponivel);
    caixinhas.push(caixinha);
  }

  return { disponiveis, caixinhas };
}

/** Amostras diárias a partir da primeira movimentação dentro da janela. */
function amostrasDoCaixa(entries: FinancialEntry[], inicio: number, fim: number): number[] {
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
  return amostras.length >= 2 ? amostras : [];
}

/**
 * Série do patrimônio com as partes escolhidas. Sem série de cripto, usa o
 * histórico do caixa (disponível e/ou caixinha).
 */
export function montarSerieTotal({
  pontos,
  entries,
  inicio = Date.now(),
  fim = Date.now(),
  componentes = COMPONENTES_PADRAO,
}: {
  pontos: PontoPatrimonio[];
  entries: FinancialEntry[];
  inicio?: number;
  fim?: number;
  componentes?: PatrimonioComponentes;
}): PontoPatrimonio[] {
  if (!componentes.cripto && !componentes.dinheiro && !componentes.caixinha) return [];

  let amostras: number[];
  let cripto: number[];
  if (pontos.length) {
    amostras = pontos.map((p) => p.t);
    cripto = pontos.map((p) => p.valor);
  } else if (componentes.dinheiro || componentes.caixinha) {
    amostras = amostrasDoCaixa(entries, inicio, fim);
    cripto = [];
  } else {
    return [];
  }
  if (amostras.length < 2) return [];

  const caixa = serieCaixa(amostras, entries);
  return amostras.map((t, i) => ({
    t,
    valor:
      (componentes.cripto ? (cripto[i] ?? 0) : 0) +
      (componentes.dinheiro ? (caixa.disponiveis[i] ?? 0) : 0) +
      (componentes.caixinha ? (caixa.caixinhas[i] ?? 0) : 0),
  }));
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
  return montarSerieTotal({
    pontos: [],
    entries,
    inicio,
    fim,
    componentes: { cripto: false, dinheiro: true, caixinha: false },
  });
}

/**
 * Quanto do patrimônio selecionado a série consegue representar. Dinheiro e
 * caixinha entram inteiros; a cripto só na parte coberta pelas séries de preço.
 */
export function coberturaTotal({
  coberturaCripto,
  crypto,
  cash,
  caixinha = 0,
  componentes = COMPONENTES_PADRAO,
}: {
  coberturaCripto: number;
  crypto: number;
  cash: number;
  caixinha?: number;
  componentes?: PatrimonioComponentes;
}): number {
  const cripto = componentes.cripto ? crypto : 0;
  const dinheiro = componentes.dinheiro ? cash : 0;
  const guardado = componentes.caixinha ? caixinha : 0;
  const total = cripto + dinheiro + guardado;
  if (!(total > 0)) return 0;
  const coberto = coberturaCripto * cripto + dinheiro + guardado;
  return Math.min(1, Math.max(0, coberto / total));
}
