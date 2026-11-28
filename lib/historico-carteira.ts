import type { Lancamento } from '@/lib/supabase';

// Histórico do patrimônio montado a partir de duas fontes reais:
// - os lançamentos do usuário (quantidade em posse em cada dia);
// - o histórico de preços que a CoinGecko devolve por ativo.
// Nada aqui inventa preço: se um ativo não tiver série, ele fica fora do
// gráfico e a cobertura é informada para a tela.

export type Periodo = '24h' | '7d' | '30d' | '90d' | 'total';

export const PERIODOS: { valor: Periodo; rotulo: string }[] = [
  { valor: '24h', rotulo: '24h' },
  { valor: '7d', rotulo: '7 dias' },
  { valor: '30d', rotulo: '30 dias' },
  { valor: '90d', rotulo: '90 dias' },
  { valor: 'total', rotulo: 'Total' },
];

/** Par `[timestamp em ms, preço em BRL]` devolvido pela CoinGecko. */
export type PontoPreco = [number, number];

export type PontoPatrimonio = { t: number; valor: number };

const DIA_MS = 86_400_000;
const LIMITE_DIAS_DEMO = 365;

function diaUTC(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

function inicioDoDia(data: string): number {
  return Date.parse(`${data}T00:00:00Z`);
}

/** Data do primeiro lançamento (AAAA-MM-DD) ou null. */
export function primeiroLancamento(lancs: Lancamento[]): string | null {
  let menor: string | null = null;
  for (const l of lancs) {
    if (!l.data) continue;
    if (menor == null || l.data < menor) menor = l.data;
  }
  return menor;
}

/**
 * Janela do período selecionado. O plano Demo da CoinGecko só entrega 365
 * dias, então "Total" nunca olha além disso — a tela avisa quando limitar.
 */
export function janelaDoPeriodo(
  periodo: Periodo,
  lancs: Lancamento[],
  agora = Date.now(),
): { inicio: number; dias: number; limitado: boolean } {
  const primeiro = primeiroLancamento(lancs);
  const desdePrimeiro = primeiro
    ? Math.max(1, Math.ceil((agora - inicioDoDia(primeiro)) / DIA_MS))
    : 30;

  switch (periodo) {
    case '24h':
      return { inicio: agora - DIA_MS, dias: 1, limitado: false };
    case '7d':
      return { inicio: agora - 7 * DIA_MS, dias: 7, limitado: false };
    case '30d':
      return { inicio: agora - 30 * DIA_MS, dias: 30, limitado: false };
    case '90d':
      return { inicio: agora - 90 * DIA_MS, dias: 90, limitado: false };
    default: {
      const dias = Math.min(LIMITE_DIAS_DEMO, Math.max(7, desdePrimeiro));
      return { inicio: agora - dias * DIA_MS, dias, limitado: desdePrimeiro > LIMITE_DIAS_DEMO };
    }
  }
}

/**
 * Monta a série de patrimônio. Só entram ativos que têm série de preços;
 * `cobertura` diz quanto do valor atual essas séries representam.
 * Os pontos seguem os timestamps reais da CoinGecko (horários no recorte de
 * 24h, diários nos demais).
 */
export function montarSeriePatrimonio({
  lancs,
  series,
  precosAtuais,
  inicio,
  fim = Date.now(),
}: {
  lancs: Lancamento[];
  /** Série de preços por símbolo (chave em maiúsculas). */
  series: Map<string, PontoPreco[]>;
  /** Preço atual por símbolo — fecha o gráfico no valor real de hoje. */
  precosAtuais: Map<string, number>;
  inicio: number;
  fim?: number;
}): { pontos: PontoPatrimonio[]; cobertura: number } {
  const porSimbolo = new Map<string, PontoPreco[]>();
  // Só entram amostras com preço real; o início da janela não é um ponto.
  const tempos = new Set<number>([fim]);

  for (const [simbolo, serie] of series) {
    const limpa = serie
      .filter(([t, preco]) => Number.isFinite(t) && Number.isFinite(preco) && preco > 0)
      .sort((a, b) => a[0] - b[0]);
    if (limpa.length < 2) continue;
    porSimbolo.set(simbolo, limpa);
    for (const [t] of limpa) {
      if (t >= inicio && t <= fim) tempos.add(t);
    }
  }

  let amostras = [...tempos].sort((a, b) => a - b);
  // Um teto evita séries gigantes em telas pequenas; mantém o último ponto.
  if (amostras.length > 400) {
    const passo = (amostras.length - 1) / 399;
    amostras = Array.from({ length: 400 }, (_, i) => amostras[Math.round(i * passo)]);
  }
  if (amostras.length < 2) return { pontos: [], cobertura: 0 };

  // Lançamentos ordenados por data para acumular a quantidade em posse.
  const eventos = [...lancs]
    .filter((l) => l.data)
    .sort((a, b) => (a.data !== b.data ? (a.data < b.data ? -1 : 1) : a.created_at < b.created_at ? -1 : 1));

  const qtd = new Map<string, number>();
  const indices = new Map<string, number>();
  let cursor = 0;
  const pontos: PontoPatrimonio[] = [];

  for (const t of amostras) {
    const dia = diaUTC(t);
    while (cursor < eventos.length && eventos[cursor].data <= dia) {
      const l = eventos[cursor];
      const s = l.simbolo.toUpperCase();
      const delta = l.tipo === 'venda' ? -l.quantidade : l.quantidade;
      qtd.set(s, (qtd.get(s) ?? 0) + delta);
      cursor++;
    }

    let valor = 0;
    for (const [simbolo, quantidade] of qtd) {
      if (quantidade === 0) continue;
      const precos = porSimbolo.get(simbolo);
      if (!precos) continue;

      if (t === fim) {
        const atual = precosAtuais.get(simbolo);
        if (atual != null) { valor += quantidade * atual; continue; }
      }

      // Avança o ponteiro só para frente: série e amostras estão ordenadas.
      let i = indices.get(simbolo) ?? 0;
      while (i + 1 < precos.length && precos[i + 1][0] <= t) i++;
      indices.set(simbolo, i);
      if (precos[i][0] <= t) valor += quantidade * precos[i][1];
    }
    pontos.push({ t, valor });
  }

  // Cobertura: quanto do patrimônio atual as séries conseguem representar.
  let atualTotal = 0;
  let atualCoberto = 0;
  for (const [simbolo, quantidade] of qtd) {
    if (quantidade === 0) continue;
    const preco = precosAtuais.get(simbolo);
    if (preco == null) continue;
    atualTotal += quantidade * preco;
    if (porSimbolo.has(simbolo)) atualCoberto += quantidade * preco;
  }
  const cobertura = atualTotal > 0 ? atualCoberto / atualTotal : 0;

  return { pontos, cobertura };
}

/**
 * Variação de mercado nas últimas 24h a partir de uma série de preços.
 * É dado público do ativo (não é o resultado da posição do usuário).
 */
export function variacao24h(serie: PontoPreco[] | undefined): number | null {
  if (!serie || serie.length < 2) return null;
  const [tFim, precoFim] = serie[serie.length - 1];
  const alvo = tFim - 24 * 60 * 60 * 1000;
  let base: number | null = null;
  for (const [t, preco] of serie) {
    if (t > alvo) break;
    base = preco;
  }
  if (base == null) base = serie[0][1];
  if (!(base > 0) || !(precoFim > 0)) return null;
  return ((precoFim - base) / base) * 100;
}

export function variacaoDaSerie(pontos: PontoPatrimonio[]): { absoluta: number; percentual: number | null } | null {
  if (pontos.length < 2) return null;
  const primeiro = pontos[0].valor;
  const ultimo = pontos[pontos.length - 1].valor;
  const absoluta = ultimo - primeiro;
  return { absoluta, percentual: primeiro > 0 ? (absoluta / primeiro) * 100 : null };
}

/** Mensagem curta usada nos eixos e dicas do gráfico. */
export function diaCurto(t: number): string {
  // UTC para casar com os timestamps da CoinGecko e com `diaUTC` acima.
  return new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
}

/**
 * Identificador da CoinGecko por símbolo, usando o que já está salvo no
 * lançamento/cotação e, por último, a tabela local de moedas conhecidas.
 */
export function idsDosAtivos(
  posicoes: { simbolo: string; saldo: number }[],
  lancs: Lancamento[],
  cots: { simbolo: string; coingecko_id: string | null }[],
  moedas: Record<string, { id: string }>,
): Map<string, string> {
  const porSimbolo = new Map<string, string>();
  for (const l of lancs) {
    const s = l.simbolo.toUpperCase();
    if (l.coingecko_id && !porSimbolo.has(s)) porSimbolo.set(s, l.coingecko_id);
  }
  for (const c of cots) {
    const s = c.simbolo.toUpperCase();
    if (c.coingecko_id && !porSimbolo.has(s)) porSimbolo.set(s, c.coingecko_id);
  }
  for (const p of posicoes) {
    if (Math.abs(p.saldo) <= 1e-9) continue;
    const s = p.simbolo.toUpperCase();
    if (!porSimbolo.has(s) && moedas[s]) porSimbolo.set(s, moedas[s].id);
  }
  return porSimbolo;
}

