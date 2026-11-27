import { createClient } from '@supabase/supabase-js';
import { buscarCotacoes, buscarLancamentos } from '@/lib/supabase';
import { calcularCarteira, EPS } from '@/lib/carteira';
import { MOEDAS } from '@/lib/util';
import { mercado, resolverIdNoServidor } from '@/lib/coingecko';
import type { AnaliseMercado, AtivoAnalise, Risco, Sugestao, Tendencia } from '@/lib/analise';

export const maxDuration = 60;

const BASE_URL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
const MODELO = process.env.DEEPSEEK_MODEL || 'deepseek-flash';
const AVISO =
  'Conteúdo educativo gerado por IA a partir de dados históricos. Não é recomendação de investimento. Criptomoedas são voláteis e podem perder valor; a decisão é sua.';

type Metrica = Omit<AtivoAnalise, 'tendencia' | 'sugestao' | 'confianca' | 'suporte' | 'resistencia' | 'cenario_positivo' | 'cenario_negativo' | 'motivo'>;

type Ponto = { t: number; p: number };

const cacheSeries = new Map<string, { expira: number; pontos: Ponto[] }>();

function rsi(precos: number[], periodo = 14): number | null {
  if (precos.length < periodo + 1) return null;
  let ganhos = 0;
  let perdas = 0;
  for (let i = precos.length - periodo; i < precos.length; i++) {
    const d = precos[i] - precos[i - 1];
    if (d >= 0) ganhos += d;
    else perdas -= d;
  }
  if (perdas === 0) return 100;
  const rs = ganhos / perdas;
  return 100 - 100 / (1 + rs);
}

async function serie(id: string): Promise<Ponto[] | null> {
  const agora = Date.now();
  const salvo = cacheSeries.get(id);
  if (salvo && salvo.expira > agora) return salvo.pontos;
  try {
    const r = await mercado(id, 30);
    if (!r.ok) return null;
    const j = await r.json();
    const pontos = (Array.isArray(j.prices) ? j.prices : [])
      .map((p: unknown) => ({ t: Number((p as unknown[])[0]), p: Number((p as unknown[])[1]) }))
      .filter((p: Ponto) => Number.isFinite(p.t) && Number.isFinite(p.p) && p.p > 0);
    if (pontos.length < 2) return null;
    cacheSeries.set(id, { expira: agora + 5 * 60_000, pontos });
    return pontos;
  } catch {
    return null;
  }
}

// Preço mais próximo de um instante (usado na variação de 7 dias).
function precoPerto(pontos: Ponto[], alvo: number): number | null {
  let melhor: Ponto | null = null;
  for (const p of pontos) {
    if (!melhor || Math.abs(p.t - alvo) < Math.abs(melhor.t - alvo)) melhor = p;
  }
  return melhor?.p ?? null;
}

// Um fechamento por dia (UTC) para o RSI.
function fechamentosDiarios(pontos: Ponto[]): number[] {
  const porDia = new Map<string, number>();
  for (const p of pontos) porDia.set(new Date(p.t).toISOString().slice(0, 10), p.p);
  return [...porDia.values()];
}

function numero(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function texto(v: unknown, limite = 400): string {
  return typeof v === 'string' ? v.slice(0, limite) : '';
}

function normalizarTendencia(v: unknown): Tendencia {
  return v === 'alta' || v === 'baixa' || v === 'lateral' ? v : 'lateral';
}

function normalizarSugestao(v: unknown): Sugestao {
  return v === 'comprar_aos_poucos' || v === 'vender_parcial' || v === 'aguardar' || v === 'manter' ? v : 'manter';
}

function normalizarRisco(v: unknown): Risco {
  return v === 'baixo' || v === 'alto' || v === 'medio' ? v : 'medio';
}

export async function GET(req: Request) {
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return Response.json({ erro: 'Não autenticado.' }, { status: 401 });

  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error } = await sb.auth.getUser(token);
  if (error || !u.user) return Response.json({ erro: 'Sessão inválida.' }, { status: 401 });

  const { data, error: erroBusca } = await sb
    .from('analises_mercado')
    .select('analise')
    .eq('user_id', u.user.id)
    .maybeSingle();

  if (erroBusca) {
    console.error('analise GET:', erroBusca.message);
    return Response.json({ erro: 'Não consegui carregar a última análise.' }, { status: 500 });
  }

  return Response.json({ analise: data?.analise ?? null });
}

export async function POST(req: Request) {
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return Response.json({ erro: 'Não autenticado.' }, { status: 401 });

  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: eu } = await sb.auth.getUser(token);
  if (eu || !u.user) return Response.json({ erro: 'Sessão inválida. Entre de novo.' }, { status: 401 });

  const chave = process.env.DEEPSEEK_API_KEY;
  if (!chave) return Response.json({ erro: 'A análise ainda não foi configurada (falta DEEPSEEK_API_KEY).' }, { status: 503 });

  try {
    const [lancs, cots] = await Promise.all([buscarLancamentos(sb), buscarCotacoes(sb)]);
    const { posicoes } = calcularCarteira(lancs, cots);
    const abertas = posicoes
      .filter((p) => Math.abs(p.saldo) > EPS)
      .sort((a, b) => (b.valorAtual ?? 0) - (a.valorAtual ?? 0))
      .slice(0, 10);

    if (!abertas.length) {
      return Response.json({ erro: 'Você ainda não tem posições para analisar. Registre uma compra primeiro.' }, { status: 400 });
    }

    const total = abertas.reduce((s, p) => s + Math.abs(p.valorAtual ?? p.custo), 0) || 1;

    const metricas: Metrica[] = [];
    for (const p of abertas) {
      const id =
        cots.find((c) => c.simbolo.toUpperCase() === p.simbolo.toUpperCase())?.coingecko_id ??
        lancs.find((l) => l.simbolo.toUpperCase() === p.simbolo.toUpperCase())?.coingecko_id ??
        MOEDAS[p.simbolo.toUpperCase()]?.id ??
        (await resolverIdNoServidor({ coingecko_id: null, simbolo: p.simbolo }));

      const pontos = id ? await serie(id) : null;
      const ultimoPonto = pontos?.[pontos.length - 1] ?? null;
      const ultimo = ultimoPonto?.p ?? null;
      const preco7 = pontos && ultimoPonto ? precoPerto(pontos, ultimoPonto.t - 7 * 86400000) : null;
      const preco30 = pontos?.[0]?.p ?? null;
      const diarios = pontos ? fechamentosDiarios(pontos) : null;
      const precoAtual = p.cotacao ?? ultimo;

      metricas.push({
        simbolo: p.simbolo,
        nome: p.nome,
        plataforma: p.plataforma,
        saldo: p.saldo,
        precoMedio: p.medio,
        precoAtual,
        valorAtual: p.valorAtual,
        lucro: p.lucro,
        lucroPct: p.pct,
        peso: (Math.abs(p.valorAtual ?? p.custo) / total) * 100,
        variacao7d: precoAtual != null && preco7 ? ((precoAtual - preco7) / preco7) * 100 : null,
        variacao30d: precoAtual != null && preco30 ? ((precoAtual - preco30) / preco30) * 100 : null,
        rsi14: diarios ? rsi(diarios) : null,
        minimo30: pontos ? Math.min(...pontos.map((ponto) => ponto.p)) : null,
        maximo30: pontos ? Math.max(...pontos.map((ponto) => ponto.p)) : null,
      });
    }

    const resumoDados = metricas.map((m) => ({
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

    const sistema = `Você é um analista de criptomoedas do MyWallet, em português do Brasil.
Analise SOMENTE os dados fornecidos (posições do usuário e métricas de preço dos últimos 30 dias).
Regras importantes:
- Não prometa retornos e não trate cenários como certeza. Use linguagem probabilística.
- Considere concentração, preço médio, lucro/prejuízo, RSI, tendência de 7/30 dias, distância de suporte/resistência.
- "Prever" significa descrever cenários prováveis e gatilhos, não garantir o futuro.
- Sugestões permitidas: manter, comprar_aos_poucos, vender_parcial, aguardar.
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
  ]
}
Inclua exatamente um item em "ativos" para cada símbolo recebido.`;

    const usuario = `Dados da carteira (JSON):\n${JSON.stringify(resumoDados)}\n\nGere a análise.`;

    const r = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${chave}` },
      body: JSON.stringify({
        model: MODELO,
        messages: [
          { role: 'system', content: sistema },
          { role: 'user', content: usuario },
        ],
        temperature: 0.4,
        max_tokens: 1800,
        thinking: { type: 'disabled' },
      }),
    });
    if (!r.ok) {
      const t = await r.text();
      console.error('analise: IA', r.status, t.slice(0, 300));
      return Response.json({ erro: 'A análise está indisponível agora. Tente de novo em instantes.' }, { status: 502 });
    }

    const j = await r.json();
    const conteudo = String(j.choices?.[0]?.message?.content ?? '').trim();
    let bruto: Record<string, unknown> = {};
    try {
      bruto = JSON.parse(conteudo.replace(/^```json\s*|```$/g, '').trim());
    } catch {
      return Response.json({ erro: 'A IA não devolveu uma análise válida. Tente de novo.' }, { status: 502 });
    }

    const modeloAtivos = Array.isArray(bruto.ativos) ? bruto.ativos as Record<string, unknown>[] : [];
    const porSimbolo = new Map(modeloAtivos.map((a) => [String(a.simbolo ?? '').toUpperCase(), a]));

    const ativos: AtivoAnalise[] = metricas.map((m) => {
      const a = porSimbolo.get(m.simbolo.toUpperCase()) ?? {};
      return {
        ...m,
        tendencia: normalizarTendencia(a.tendencia),
        sugestao: normalizarSugestao(a.sugestao),
        confianca: Math.max(0, Math.min(100, numero(a.confianca) ?? 50)),
        suporte: numero(a.suporte),
        resistencia: numero(a.resistencia),
        cenario_positivo: texto(a.cenario_positivo, 400) || 'Cenário não detalhado pela IA.',
        cenario_negativo: texto(a.cenario_negativo, 400) || 'Cenário não detalhado pela IA.',
        motivo: texto(a.motivo, 400) || 'Sem justificativa detalhada.',
      };
    });

    const analise: AnaliseMercado = {
      geradoEm: new Date().toISOString(),
      resumo: texto(bruto.resumo, 1200) || 'Não foi possível resumir a carteira.',
      risco: normalizarRisco(bruto.risco),
      diversificacao: texto(bruto.diversificacao, 600) || 'Concentração não detalhada.',
      alertas: (Array.isArray(bruto.alertas) ? bruto.alertas : []).map((a) => texto(a, 200)).filter(Boolean).slice(0, 4),
      ativos,
      aviso: AVISO,
    };

    const { error: erroSalvar } = await sb.from('analises_mercado').upsert({
      user_id: u.user.id,
      analise,
      gerado_em: analise.geradoEm,
      atualizado_em: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    if (erroSalvar) console.error('analise salvar:', erroSalvar.message);

    return Response.json(analise);
  } catch (e) {
    console.error('analise:', e);
    return Response.json({ erro: 'Não consegui gerar a análise agora. Tente de novo.' }, { status: 500 });
  }
}
