import { calculateWallet, EPS, normalizeTransaction, walletSummary, type Quote, type Transaction } from '../_shared/domain/wallet.ts';
import { categoryLabel, cryptoCashEntry, currentMonth, isInternalMove, monthKey, monthLabel, shiftMonth } from '../_shared/domain/finance.ts';
import { COINS } from '../_shared/domain/coins.ts';
import { market, resolveId } from '../_shared/coingecko.ts';
import { admin, getAppSecret } from '../_shared/supabase.ts';
import { cors, json } from '../_shared/http.ts';
import { callDeepSeek } from '../_shared/deepseek.ts';
import type { MarketAnalysis, AssetAnalysis, CryptoHighlight, MoneyHighlight, MoneyAnalysis, Risk, MoneyHealth, Suggestion, Trend } from '../_shared/domain/analysis.ts';

const DISCLAIMER =
  'Conteúdo educativo gerado por IA a partir de dados históricos. Não é recomendação de investimento. Criptomoedas são voláteis e podem perder valor; a decisão é sua.';
const INTERVAL_MIN = 50;
const COOLDOWN_MS = 5 * 60_000;
const DAILY_ANALYSIS_LIMIT = 24;

class LimitError extends Error {
  status = 429;
}

type Metric = Omit<AssetAnalysis, 'tendencia' | 'sugestao' | 'confianca' | 'suporte' | 'resistencia' | 'cenario_positivo' | 'cenario_negativo' | 'motivo'>;
type Point = { t: number; p: number };

const seriesCache = new Map<string, { expiresAt: number; points: Point[] }>();

function rsi(prices: number[], range = 14): number | null {
  if (prices.length < range + 1) return null;
  let gains = 0;
  let losses = 0;
  for (let i = prices.length - range; i < prices.length; i++) {
    const d = prices[i] - prices[i - 1];
    if (d >= 0) gains += d;
    else losses -= d;
  }
  if (losses === 0) return 100;
  return 100 - 100 / (1 + gains / losses);
}

async function series(id: string, apiKey: string | null): Promise<Point[] | null> {
  const now = Date.now();
  const savedValue = seriesCache.get(id);
  if (savedValue && savedValue.expiresAt > now) return savedValue.points;
  try {
    const r = await market(id, 30, apiKey);
    if (!r.ok) return null;
    const j = await r.json();
    const points = (Array.isArray(j.prices) ? j.prices : [])
      .map((p: unknown) => ({ t: Number((p as unknown[])[0]), p: Number((p as unknown[])[1]) }))
      .filter((p: Point) => Number.isFinite(p.t) && Number.isFinite(p.p) && p.p > 0);
    if (points.length < 2) return null;
    seriesCache.set(id, { expiresAt: now + 5 * 60_000, points });
    return points;
  } catch {
    return null;
  }
}

function nearestPrice(points: Point[], target: number): number | null {
  let best: Point | null = null;
  for (const p of points) {
    if (!best || Math.abs(p.t - target) < Math.abs(best.t - target)) best = p;
  }
  return best?.p ?? null;
}

function dailyCloses(points: Point[]): number[] {
  const byDay = new Map<string, number>();
  for (const p of points) byDay.set(new Date(p.t).toISOString().slice(0, 10), p.p);
  return [...byDay.values()];
}

function num(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function text(v: unknown, limit = 400): string {
  return typeof v === 'string' ? v.slice(0, limit) : '';
}

function normalizeTrend(v: unknown): Trend {
  return v === 'alta' || v === 'baixa' || v === 'lateral' ? v : 'lateral';
}

function normalizeSuggestion(v: unknown): Suggestion {
  return v === 'comprar_aos_poucos' || v === 'vender_parcial' || v === 'aguardar' || v === 'manter' ? v : 'manter';
}

function normalizeRisk(v: unknown): Risk {
  return v === 'baixo' || v === 'alto' || v === 'medio' ? v : 'medio';
}

function normalizeHealth(v: unknown): MoneyHealth {
  return v === 'boa' || v === 'critica' || v === 'atencao' ? v : 'atencao';
}

type MoneyRow = {
  type: string;
  amount: number;
  category: string;
  account: string | null;
  account_to: string | null;
  occurred_on: string;
  description: string;
};

/** Compras e vendas de cripto pagas ou recebidas por uma conta em reais. */
async function cryptoCashRows(userId: string): Promise<MoneyRow[]> {
  const rows: MoneyRow[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await admin
      .from('lancamentos')
      .select('id, tipo, simbolo, conta, data, valor, taxa, created_at')
      .eq('user_id', userId)
      .not('conta', 'is', null)
      .order('id', { ascending: true })
      .range(de, de + 999);
    if (error) {
      // 42703: scripts/crypto-account.sql ainda não rodou, então nada tem conta.
      if (error.code !== '42703') console.error('analise cripto em conta:', error.message);
      return rows;
    }
    for (const row of data ?? []) {
      const entry = cryptoCashEntry({ ...row, valor: Number(row.valor), taxa: Number(row.taxa ?? 0) });
      if (entry) rows.push(entry);
    }
    if (!data || data.length < 1000) break;
  }
  return rows;
}

/**
 * Retrato do dinheiro do usuário: mês atual, mês anterior, categorias de saída
 * e saldo por conta. Transferências só movem saldo entre contas.
 */
async function userMoney(userId: string) {
  const rows: MoneyRow[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await admin
      .from('financial_entries')
      .select('type, amount, category, account, account_to, occurred_on, description')
      .eq('user_id', userId)
      .order('occurred_on', { ascending: true })
      .order('id', { ascending: true })
      .range(de, de + 999);
    if (error) {
      console.error('analise dinheiro:', error.message);
      return null;
    }
    rows.push(...((data ?? []) as MoneyRow[]));
    if (!data || data.length < 1000) break;
  }
  rows.push(...await cryptoCashRows(userId));
  if (!rows.length) return null;

  const now = new Date();
  const currentMonthKey = currentMonth();
  const previousMonth = shiftMonth(currentMonthKey, -1);

  const sums = new Map<string, { incomes: number; expenses: number }>();
  const categories = new Map<string, number>();
  const previousCategories = new Map<string, number>();
  const accounts = new Map<string, number>();
  let largestExpense: { description: string; value: number; data: string } | null = null;

  const addTo = (map: Map<string, number>, apiKey: string | null | undefined, value: number) => {
    const name = apiKey?.trim();
    if (!name) return;
    map.set(name, (map.get(name) ?? 0) + value);
  };

  for (const row of rows) {
    // Caixinha e cripto só mudam o dinheiro de forma: ficam fora de entradas,
    // saídas e categorias, como no resumo do app (summaryOf). O saldo por conta
    // ainda as desconta.
    const internalMove = isInternalMove(row);
    const month = monthKey(row.occurred_on);
    const apiKey = row.type === 'income' ? 'income' : row.type === 'expense' ? 'expense' : 'transfer';
    const value = Number(row.amount) || 0;

    if (apiKey === 'transfer') {
      addTo(accounts, row.account, -value);
      addTo(accounts, row.account_to, value);
      continue;
    }

    addTo(accounts, row.account, apiKey === 'income' ? value : -value);
    if (internalMove) continue;

    const record = sums.get(month) ?? { incomes: 0, expenses: 0 };
    if (apiKey === 'income') record.incomes += value;
    else record.expenses += value;
    sums.set(month, record);

    if (apiKey === 'expense' && (month === currentMonthKey || month === previousMonth)) {
      const label = categoryLabel('expense', row.category);
      if (month === currentMonthKey) {
        categories.set(label, (categories.get(label) ?? 0) + value);
        if (!largestExpense || value > largestExpense.value) {
          largestExpense = { description: row.description || 'Movimentação', value, data: row.occurred_on };
        }
      } else {
        previousCategories.set(label, (previousCategories.get(label) ?? 0) + value);
      }
    }
  }

  const current = sums.get(currentMonthKey) ?? { incomes: 0, expenses: 0 };
  const previous = sums.get(previousMonth);
  const totalExpenses = current.expenses;
  const r2 = (value: number) => Number(value.toFixed(2));
  const balance = r2(current.incomes - current.expenses);
  const savingsPct = current.incomes > 0 ? r2((balance / current.incomes) * 100) : null;

  const sortedCategories = [...categories.entries()]
    .map(([label, value]) => ({
      rotulo: label,
      valor: r2(value),
      pct: totalExpenses > 0 ? r2((value / totalExpenses) * 100) : 0,
    }))
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 5);

  // Destaques calculados aqui: os números da frase nunca vêm da IA.
  const variation = (now: number, before: number) =>
    before > 0 ? r2(((now - before) / before) * 100) : null;
  const highlights: MoneyHighlight[] = [];
  const largest = sortedCategories[0];
  if (largest) {
    highlights.push({ tipo: 'maior_categoria', rotulo: largest.rotulo, valor: largest.valor, pct: largest.pct });
  }

  // Categoria que mais cresceu em relação ao mês passado.
  let rose: { label: string; variationPct: number } | null = null;
  for (const category of sortedCategories) {
    const before = previousCategories.get(category.rotulo) ?? 0;
    if (before <= 0) continue;
    const variationPct = r2(((category.valor - before) / before) * 100);
    if (variationPct > 0 && (!rose || variationPct > rose.variationPct)) {
      rose = { label: category.rotulo, variationPct };
    }
  }
  if (rose) {
    highlights.push({
      tipo: 'categoria_variacao',
      rotulo: rose.label,
      variacaoPct: rose.variationPct,
      mesAnterior: monthLabel(previousMonth),
    });
  }

  if (previous) {
    highlights.push({
      tipo: 'saidas',
      variacaoPct: variation(current.expenses, previous.expenses),
      mesAnterior: monthLabel(previousMonth),
    });
    highlights.push({
      tipo: 'entradas',
      variacaoPct: variation(current.incomes, previous.incomes),
      mesAnterior: monthLabel(previousMonth),
    });
  }

  highlights.push({ tipo: 'economia', saldo: balance, pct: savingsPct });

  const days = Math.max(1, now.getDate());
  if (current.expenses > 0) {
    highlights.push({ tipo: 'media_diaria', valor: r2(current.expenses / days), dias: days });
  }

  if (largestExpense) {
    highlights.push({
      tipo: 'maior_saida',
      descricao: largestExpense.description,
      valor: r2(largestExpense.value),
      data: largestExpense.data,
    });
  }

  const sortedAccounts = [...accounts.entries()]
    .map(([name, balance]) => ({ nome: name, saldo: r2(balance) }))
    .sort((a, b) => b.saldo - a.saldo);
  const negativeAccount = [...sortedAccounts].filter((account) => account.saldo < 0).sort((a, b) => a.saldo - b.saldo)[0];
  if (negativeAccount) {
    highlights.push({ tipo: 'conta_negativa', nome: negativeAccount.nome, valor: negativeAccount.saldo });
  }

  return {
    mes: {
      rotulo: monthLabel(currentMonthKey),
      entradas: r2(current.incomes),
      saidas: r2(current.expenses),
      saldo: balance,
      economiaPct: savingsPct,
    },
    anterior: previous
      ? {
          rotulo: monthLabel(previousMonth),
          entradas: r2(previous.incomes),
          saidas: r2(previous.expenses),
          saldo: r2(previous.incomes - previous.expenses),
        }
      : null,
    categorias: sortedCategories,
    destaques: highlights,
    contas: sortedAccounts,
  };
}

async function userTransactions(userId: string): Promise<Transaction[]> {
  const everything: Transaction[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await admin
      .from('lancamentos')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(de, de + 999);
    if (error) {
      console.error('analise lancamentos:', error.message);
      throw new Error('Não consegui ler os seus lançamentos agora.');
    }
    everything.push(...(data ?? []).map(normalizeTransaction));
    if (!data || data.length < 1000) break;
  }
  return everything;
}

async function globalQuotes(): Promise<Quote[]> {
  const { data, error } = await admin
    .from('precos_mercado')
    .select('simbolo, preco_brl, atualizado_em, coingecko_id');
  if (error) {
    console.error('analise precos:', error.message);
    throw new Error('Não consegui ler os preços agora.');
  }
  return (data ?? []).map((g) => ({
    simbolo: g.simbolo,
    cotacao: Number(g.preco_brl),
    data_cotacao: String(g.atualizado_em ?? '').slice(0, 10),
    coingecko_id: g.coingecko_id,
  }));
}

async function generateFor(userId: string, manual = true): Promise<MarketAnalysis> {
  const apiKey = await getAppSecret('deepseek_api_key');
  if (!apiKey) throw new Error('A análise ainda não foi configurada (falta a chave DeepSeek no Vault).');
  // Mesma chave que a função `precos` usa; sem ela a CoinGecko limita mais cedo.
  const coinGeckoKey = await getAppSecret('coingecko_api_key');

  const { data: previous } = await admin
    .from('analises_mercado')
    .select('atualizado_em')
    .eq('user_id', userId)
    .maybeSingle();
  if (previous?.atualizado_em && Date.now() - new Date(previous.atualizado_em).getTime() < COOLDOWN_MS) {
    throw new LimitError('A análise foi atualizada há menos de 5 minutos. Tente de novo em instantes.');
  }

  if (manual) {
    const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { count, error } = await admin
      .from('analises_uso')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('criado_em', since);
    if (error) {
      console.error('analises_uso count:', error.message);
    } else if ((count ?? 0) >= DAILY_ANALYSIS_LIMIT) {
      throw new LimitError('Você chegou ao limite diário de 24 análises. Tente de novo amanhã.');
    }
  }

  const [transactions, quotes, money] = await Promise.all([
    userTransactions(userId),
    globalQuotes(),
    userMoney(userId),
  ]);
  const { positions } = calculateWallet(transactions, quotes);
  const openPositions = positions
    .filter((p) => Math.abs(p.balance) > EPS)
    .sort((a, b) => (b.currentValue ?? 0) - (a.currentValue ?? 0))
    .slice(0, 10);

  if (!openPositions.length && !money) {
    throw new Error('Você ainda não tem dados para analisar. Registre uma compra ou uma movimentação de dinheiro.');
  }

  const total = openPositions.reduce((s, p) => s + Math.abs(p.currentValue ?? p.cost), 0) || 1;

  const metrics: Metric[] = [];
  for (const p of openPositions) {
    const id =
      quotes.find((c) => c.simbolo.toUpperCase() === p.symbol.toUpperCase())?.coingecko_id ??
      transactions.find((l) => l.simbolo.toUpperCase() === p.symbol.toUpperCase())?.coingecko_id ??
      COINS[p.symbol.toUpperCase()]?.id ??
      (await resolveId({ coingecko_id: null, symbol: p.symbol }, coinGeckoKey));

    const points = id ? await series(id, coinGeckoKey) : null;
    const lastPoint = points?.[points.length - 1] ?? null;
    const last = lastPoint?.p ?? null;
    const price7 = points && lastPoint ? nearestPrice(points, lastPoint.t - 7 * 86400000) : null;
    const price30 = points?.[0]?.p ?? null;
    const daily = points ? dailyCloses(points) : null;
    const currentPrice = p.quote ?? last;

    metrics.push({
      simbolo: p.symbol,
      nome: p.name,
      plataforma: p.platform,
      saldo: p.balance,
      precoMedio: p.average,
      precoAtual: currentPrice,
      valorAtual: p.currentValue,
      lucro: p.profit,
      lucroPct: p.pct,
      peso: (Math.abs(p.currentValue ?? p.cost) / total) * 100,
      variacao7d: currentPrice != null && price7 ? ((currentPrice - price7) / price7) * 100 : null,
      variacao30d: currentPrice != null && price30 ? ((currentPrice - price30) / price30) * 100 : null,
      rsi14: daily ? rsi(daily) : null,
      minimo30: points ? Math.min(...points.map((point) => point.p)) : null,
      maximo30: points ? Math.max(...points.map((point) => point.p)) : null,
    });
  }

  // Destaques de cripto calculados aqui (nada vem da IA).
  const cryptoHighlights: CryptoHighlight[] = [];
  const with30d = metrics.filter((m) => m.variacao30d != null);
  const best = [...with30d].sort((a, b) => (b.variacao30d ?? 0) - (a.variacao30d ?? 0))[0];
  const worst = [...with30d].sort((a, b) => (a.variacao30d ?? 0) - (b.variacao30d ?? 0))[0];
  if (best) {
    cryptoHighlights.push({
      tipo: 'ativo_variacao',
      simbolo: best.simbolo,
      nome: best.nome,
      variacaoPct: Number((best.variacao30d ?? 0).toFixed(2)),
      janela: '30d',
      positivo: true,
    });
  }
  if (worst && worst.simbolo !== best?.simbolo) {
    cryptoHighlights.push({
      tipo: 'ativo_variacao',
      simbolo: worst.simbolo,
      nome: worst.nome,
      variacaoPct: Number((worst.variacao30d ?? 0).toFixed(2)),
      janela: '30d',
      positivo: false,
    });
  }
  const largestPosition = [...metrics].sort((a, b) => b.peso - a.peso)[0];
  if (largestPosition) {
    cryptoHighlights.push({
      tipo: 'maior_posicao',
      simbolo: largestPosition.simbolo,
      nome: largestPosition.nome,
      pesoPct: Number(largestPosition.peso.toFixed(2)),
    });
  }
  if (metrics.length) {
    // Resultado da carteira inteira, não só das 10 posições enviadas à IA.
    const { naoReal: unrealized, invested } = walletSummary(positions);
    cryptoHighlights.push({
      tipo: 'resultado',
      valor: Number(unrealized.toFixed(2)),
      pct: invested > 0 ? Number(((unrealized / invested) * 100).toFixed(2)) : null,
    });
  }
  if (largestPosition && metrics.length > 1 && largestPosition.peso >= 50) {
    cryptoHighlights.push({
      tipo: 'concentracao',
      simbolo: largestPosition.simbolo,
      pesoPct: Number(largestPosition.peso.toFixed(2)),
    });
  }

  const summaryPayload = metrics.map((m) => ({
    simbolo: m.simbolo,
    nome: m.nome,
    plataforma: m.plataforma,
    saldo: Number(m.saldo.toFixed(8)),
    preco_medio: Number(m.precoMedio.toFixed(2)),
    preco_atual: m.precoAtual != null ? Number(m.precoAtual.toFixed(2)) : null,
    valor_atual: m.valorAtual != null ? Number(m.valorAtual.toFixed(2)) : null,
    lucro_reais: m.lucro != null ? Number(m.lucro.toFixed(2)) : null,
    lucro_pct: m.lucroPct != null ? Number(m.lucroPct.toFixed(2)) : null,
    peso_carteira_pct: Number(m.peso.toFixed(2)),
    variacao_7d_pct: m.variacao7d != null ? Number(m.variacao7d.toFixed(2)) : null,
    variacao_30d_pct: m.variacao30d != null ? Number(m.variacao30d.toFixed(2)) : null,
    rsi_14: m.rsi14 != null ? Number(m.rsi14.toFixed(1)) : null,
    minimo_30d: m.minimo30 != null ? Number(m.minimo30.toFixed(2)) : null,
    maximo_30d: m.maximo30 != null ? Number(m.maximo30.toFixed(2)) : null,
  }));

  const system = `Você é um analista financeiro do MyWallet, em português do Brasil.
Analise SOMENTE os dados fornecidos: posições de cripto (com métricas de preço dos últimos 30 dias) e o fluxo de dinheiro em reais.

DINHEIRO
- Use o bloco "Dinheiro" (mês atual, mês anterior, categorias de saída e saldo por conta).
- Transferências entre contas NÃO são receita nem despesa: ignore no fluxo.
- Avalie taxa de economia (saldo ÷ entradas), maiores categorias de saída, diferença para o mês anterior e contas negativas.
- Se não vier o bloco Dinheiro, NÃO inclua o campo "dinheiro" na resposta.

CRIPTO
- Considere concentração, preço médio, lucro/prejuízo, RSI, tendência de 7/30 dias, distância de suporte/resistência.
- Se não houver ativos, devolva "ativos": [].

Regras gerais:
- Não prometa retornos e não trate cenários como certeza. Use linguagem probabilística.
- "Prever" significa descrever cenários prováveis e gatilhos, não garantir o futuro.
- Sugestões de cripto permitidas: manter, comprar_aos_poucos, vender_parcial, aguardar.
- Se os dados forem insuficientes para um ativo, seja conservador (aguardar/manter) e explique.
- Responda APENAS com JSON válido, sem markdown, no formato:
{
  "resumo": "2 a 4 frases sobre a carteira e o momento",
  "risco": "baixo|medio|alto",
  "diversificacao": "1 a 2 frases sobre concentração e correlação",
  "alertas": ["até 4 alertas curtos"],
  "ativos": [
    {
      "simbolo": "BTC",
      "tendencia": "alta|baixa|lateral",
      "sugestao": "manter|comprar_aos_poucos|vender_parcial|aguardar",
      "confianca": 0,
      "suporte": 0,
      "resistencia": 0,
      "cenario_positivo": "o que pode acontecer se X",
      "cenario_negativo": "o que pode acontecer se Y",
      "motivo": "justificativa curta ligada aos dados"
    }
  ],
  "dinheiro": {
    "resumo": "2 a 3 frases sobre o fluxo do mês",
    "saude": "boa|atencao|critica",
    "alertas": ["até 3 alertas curtos"],
    "sugestoes": ["até 3 ações práticas e educativas"]
  }
}
Inclua exatamente um item em "ativos" para cada símbolo recebido.`;

  const user = `Dados da carteira (JSON):\n${JSON.stringify(summaryPayload)}\n\nDados de dinheiro (JSON):\n${JSON.stringify(money)}\n\nGere a análise.`;

  const r = await callDeepSeek(
    { apiKey, baseUrl: Deno.env.get('DEEPSEEK_BASE_URL'), model: Deno.env.get('DEEPSEEK_MODEL') },
    {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.4,
      max_tokens: 2200,
    },
  );
  if (!r.ok) {
    const t = await r.text();
    console.error('analise: IA', r.status, t.slice(0, 300));
    throw new Error('A análise está indisponível agora. Tente de novo em instantes.');
  }

  const j = await r.json();
  const body = String(j.choices?.[0]?.message?.content ?? '').trim();
  let raw: Record<string, unknown> = {};
  try {
    raw = JSON.parse(body.replace(/^```json\s*|```$/g, '').trim());
  } catch {
    throw new Error('A IA não devolveu uma análise válida. Tente de novo.');
  }

  const assetModel = Array.isArray(raw.ativos) ? raw.ativos as Record<string, unknown>[] : [];
  const bySymbol = new Map(assetModel.map((a) => [String(a.simbolo ?? '').toUpperCase(), a]));

  const assets: AssetAnalysis[] = metrics.map((m) => {
    const a = bySymbol.get(m.simbolo.toUpperCase()) ?? {};
    return {
      ...m,
      tendencia: normalizeTrend(a.tendencia),
      sugestao: normalizeSuggestion(a.sugestao),
      confianca: Math.max(0, Math.min(100, num(a.confianca) ?? 50)),
      suporte: num(a.suporte),
      resistencia: num(a.resistencia),
      cenario_positivo: text(a.cenario_positivo, 400) || 'Cenário não detalhado pela IA.',
      cenario_negativo: text(a.cenario_negativo, 400) || 'Cenário não detalhado pela IA.',
      motivo: text(a.motivo, 400) || 'Sem justificativa detalhada.',
    };
  });

  const aiMoney = (raw.dinheiro ?? {}) as Record<string, unknown>;
  const moneyAnalysis: MoneyAnalysis | undefined = money
    ? {
        resumo: text(aiMoney.resumo, 800) || 'Sem resumo do dinheiro.',
        saude: normalizeHealth(aiMoney.saude),
        alertas: (Array.isArray(aiMoney.alertas) ? aiMoney.alertas : [])
          .map((a) => text(a, 200)).filter(Boolean).slice(0, 3),
        sugestoes: (Array.isArray(aiMoney.sugestoes) ? aiMoney.sugestoes : [])
          .map((a) => text(a, 240)).filter(Boolean).slice(0, 3),
        mes: money.mes,
        anterior: money.anterior,
        categorias: money.categorias,
        destaques: money.destaques,
        contas: money.contas,
      }
    : undefined;

  const analysis: MarketAnalysis = {
    geradoEm: new Date().toISOString(),
    resumo: text(raw.resumo, 1200) || 'Não foi possível resumir a carteira.',
    risco: normalizeRisk(raw.risco),
    diversificacao: text(raw.diversificacao, 600) || 'Concentração não detalhada.',
    alertas: (Array.isArray(raw.alertas) ? raw.alertas : []).map((a) => text(a, 200)).filter(Boolean).slice(0, 4),
    ativos: assets,
    ...(cryptoHighlights.length ? { destaques: cryptoHighlights } : {}),
    ...(moneyAnalysis ? { dinheiro: moneyAnalysis } : {}),
    aviso: DISCLAIMER,
  };

  const { error } = await admin.from('analises_mercado').upsert({
    user_id: userId,
    analise: analysis,
    gerado_em: analysis.geradoEm,
    atualizado_em: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) {
    console.error('analise salvar:', error.message);
    throw new Error('Não consegui salvar a análise agora.');
  }

  if (manual) {
    const { error: usageError } = await admin.from('analises_uso').insert({ user_id: userId });
    if (usageError) console.error('analises_uso insert:', usageError.message);
  }

  return analysis;
}

async function generateBatch() {
  const startsAt = Date.now();
  // Quem tem posições de cripto ou movimentações de dinheiro entra no lote.
  const [{ data: fromCrypto }, { data: fromMoney }] = await Promise.all([
    admin.from('lancamentos').select('user_id').limit(5000),
    admin.from('financial_entries').select('user_id').limit(5000),
  ]);

  const users = [...new Set(
    [...(fromCrypto ?? []), ...(fromMoney ?? [])].map((row) => String(row.user_id)),
  )];
  const { data: latest } = await admin
    .from('analises_mercado')
    .select('user_id, atualizado_em')
    .in('user_id', users);

  const last = new Map((latest ?? []).map((a) => [String(a.user_id), String(a.atualizado_em)]));
  const limit = Date.now() - INTERVAL_MIN * 60_000;
  const pendingItems = users
    .filter((id) => {
      const when = last.get(id);
      return !when || new Date(when).getTime() < limit;
    })
    .sort((a, b) => (last.get(a) ?? '').localeCompare(last.get(b) ?? ''));

  let generated = 0;
  let skipped = users.length - pendingItems.length;
  const errorList: { user_id: string; erro: string }[] = [];

  for (const id of pendingItems) {
    if (Date.now() - startsAt > 100_000) break;
    try {
      await generateFor(id, false);
      generated++;
    } catch (e) {
      const message = (e as Error).message;
      if (/dados para analisar/i.test(message)) {
        skipped++;
      } else {
        console.error('analise lote', id, message);
        errorList.push({ user_id: id, erro: message });
      }
    }
  }

  return json({ ok: true, usuarios: users.length, gerados: generated, pulados: skipped, erros: errorList });
}

// O token já foi validado por admin.auth.getUser; aqui só lemos o claim `aal`.
// Usuários com fator verificado só recebem dados da carteira em AAL2.
function jwtAal(token: string): string {
  try {
    const piece = token.split('.')[1] ?? '';
    const json = atob(piece.replace(/-/g, '+').replace(/_/g, '/'));
    const claims = JSON.parse(json) as { aal?: unknown };
    return typeof claims.aal === 'string' ? claims.aal : 'aal1';
  } catch {
    return 'aal1';
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors() });

  const cronSecret = (await getAppSecret('analises_secret')) ?? '';
  const secret = req.headers.get('x-cron-secret') ?? '';
  const authorization = req.headers.get('authorization') ?? '';
  const token = authorization.replace(/^Bearer\s+/i, '');

  if (cronSecret && secret === cronSecret) {
    try {
      return await generateBatch();
    } catch (e) {
      console.error('analise lote:', e);
      return json({ ok: false, erro: (e as Error).message }, 500);
    }
  }

  if (!token) return json({ erro: 'Não autenticado.' }, 401);

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return json({ erro: 'Sessão inválida. Entre de novo.' }, 401);

  const hasFactor = (data.user.factors ?? []).some(
    (f) => f.status === 'verified' && f.factor_type !== 'recovery_code',
  );
  if (hasFactor && jwtAal(token) !== 'aal2') {
    return json({ erro: 'Confirme o segundo fator antes de gerar a análise.' }, 403);
  }

  const { data: profile, error: profileError } = await admin
    .from('usuarios')
    .select('status')
    .eq('id', data.user.id)
    .maybeSingle();
  if (!profileError && profile?.status !== 'aprovado') {
    return json({ erro: 'Cadastro aguardando aprovação.' }, 403);
  }

  try {
    const analysis = await generateFor(data.user.id);
    return json(analysis);
  } catch (e) {
    console.error('analise:', e);
    const status = e instanceof LimitError ? e.status : 500;
    return json({ erro: (e as Error).message }, status);
  }
});
