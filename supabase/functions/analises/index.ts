import { createClient } from 'npm:@supabase/supabase-js@2';
import { calcularCarteira, EPS } from './carteira.ts';
import { MOEDAS, mercado, resolverId } from './coingecko.ts';
import type { AnaliseMercado, AtivoAnalise, Cotacao, Lancamento, Risco, Sugestao, Tendencia } from './tipos.ts';

const BASE_URL = Deno.env.get('DEEPSEEK_BASE_URL') || 'https://api.deepseek.com';
const MODELO = Deno.env.get('DEEPSEEK_MODEL') || 'deepseek-flash';
const AVISO =
  'Conteúdo educativo gerado por IA a partir de dados históricos. Não é recomendação de investimento. Criptomoedas são voláteis e podem perder valor; a decisão é sua.';
const INTERVALO_MIN = 50;
const COOLDOWN_MS = 5 * 60_000;
const LIMITE_ANALISES_DIA = 24;

class LimiteError extends Error {
  status = 429;
}

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

// Segredos ficam criptografados no Vault; a RPC é exclusiva da service role.
async function getAppSecret(nome: string): Promise<string | null> {
  const { data, error } = await admin.rpc('get_app_secret', { p_nome: nome });
  if (error) {
    console.error('get_app_secret', nome, error.message);
    return null;
  }
  return typeof data === 'string' ? data : null;
}

type Metrica = Omit<AtivoAnalise, 'tendencia' | 'sugestao' | 'confianca' | 'suporte' | 'resistencia' | 'cenario_positivo' | 'cenario_negativo' | 'motivo'>;
type Ponto = { t: number; p: number };

const cacheSeries = new Map<string, { expira: number; pontos: Ponto[] }>();

function cors() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors(), 'Content-Type': 'application/json', Connection: 'keep-alive' },
  });
}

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
  return 100 - 100 / (1 + ganhos / perdas);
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

function precoPerto(pontos: Ponto[], alvo: number): number | null {
  let melhor: Ponto | null = null;
  for (const p of pontos) {
    if (!melhor || Math.abs(p.t - alvo) < Math.abs(melhor.t - alvo)) melhor = p;
  }
  return melhor?.p ?? null;
}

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

function normalizarLancamento(l: Record<string, unknown>): Lancamento {
  return {
    ...(l as unknown as Lancamento),
    numero: Number(l.numero),
    quantidade: Number(l.quantidade),
    valor: Number(l.valor),
    taxa: Number(l.taxa ?? 0),
    cotacao: Number(l.cotacao),
  };
}

async function lancamentosDoUsuario(userId: string): Promise<Lancamento[]> {
  const todos: Lancamento[] = [];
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
    todos.push(...(data ?? []).map(normalizarLancamento));
    if (!data || data.length < 1000) break;
  }
  return todos;
}

async function cotacoesGlobais(): Promise<Cotacao[]> {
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

async function gerarPara(userId: string, manual = true): Promise<AnaliseMercado> {
  const chave = await getAppSecret('deepseek_api_key');
  if (!chave) throw new Error('A análise ainda não foi configurada (falta a chave DeepSeek no Vault).');

  const { data: anterior } = await admin
    .from('analises_mercado')
    .select('atualizado_em')
    .eq('user_id', userId)
    .maybeSingle();
  if (anterior?.atualizado_em && Date.now() - new Date(anterior.atualizado_em).getTime() < COOLDOWN_MS) {
    throw new LimiteError('A análise foi atualizada há menos de 5 minutos. Tente de novo em instantes.');
  }

  if (manual) {
    const desde = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { count, error } = await admin
      .from('analises_uso')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('criado_em', desde);
    if (error) {
      console.error('analises_uso count:', error.message);
    } else if ((count ?? 0) >= LIMITE_ANALISES_DIA) {
      throw new LimiteError('Você chegou ao limite diário de 24 análises. Tente de novo amanhã.');
    }
  }

  const [lancs, cots] = await Promise.all([lancamentosDoUsuario(userId), cotacoesGlobais()]);
  const { posicoes } = calcularCarteira(lancs, cots);
  const abertas = posicoes
    .filter((p) => Math.abs(p.saldo) > EPS)
    .sort((a, b) => (b.valorAtual ?? 0) - (a.valorAtual ?? 0))
    .slice(0, 10);

  if (!abertas.length) throw new Error('Você ainda não tem posições para analisar. Registre uma compra primeiro.');

  const total = abertas.reduce((s, p) => s + Math.abs(p.valorAtual ?? p.custo), 0) || 1;

  const metricas: Metrica[] = [];
  for (const p of abertas) {
    const id =
      cots.find((c) => c.simbolo.toUpperCase() === p.simbolo.toUpperCase())?.coingecko_id ??
      lancs.find((l) => l.simbolo.toUpperCase() === p.simbolo.toUpperCase())?.coingecko_id ??
      MOEDAS[p.simbolo.toUpperCase()]?.id ??
      (await resolverId({ coingecko_id: null, simbolo: p.simbolo }));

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
    throw new Error('A análise está indisponível agora. Tente de novo em instantes.');
  }

  const j = await r.json();
  const conteudo = String(j.choices?.[0]?.message?.content ?? '').trim();
  let bruto: Record<string, unknown> = {};
  try {
    bruto = JSON.parse(conteudo.replace(/^```json\s*|```$/g, '').trim());
  } catch {
    throw new Error('A IA não devolveu uma análise válida. Tente de novo.');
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

  const { error } = await admin.from('analises_mercado').upsert({
    user_id: userId,
    analise,
    gerado_em: analise.geradoEm,
    atualizado_em: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) {
    console.error('analise salvar:', error.message);
    throw new Error('Não consegui salvar a análise agora.');
  }

  if (manual) {
    const { error: erroUso } = await admin.from('analises_uso').insert({ user_id: userId });
    if (erroUso) console.error('analises_uso insert:', erroUso.message);
  }

  return analise;
}

async function gerarLote() {
  const inicio = Date.now();
  const { data: linhas, error } = await admin
    .from('lancamentos')
    .select('user_id')
    .limit(5000);
  if (error) {
    console.error('analise lote:', error.message);
    return json({ ok: false, erro: 'Não consegui listar os usuários agora.' }, 500);
  }

  const usuarios = [...new Set((linhas ?? []).map((l) => String(l.user_id)))];
  const { data: ultimas } = await admin
    .from('analises_mercado')
    .select('user_id, atualizado_em')
    .in('user_id', usuarios);

  const ultimo = new Map((ultimas ?? []).map((a) => [String(a.user_id), String(a.atualizado_em)]));
  const limite = Date.now() - INTERVALO_MIN * 60_000;
  const pendentes = usuarios
    .filter((id) => {
      const quando = ultimo.get(id);
      return !quando || new Date(quando).getTime() < limite;
    })
    .sort((a, b) => (ultimo.get(a) ?? '').localeCompare(ultimo.get(b) ?? ''));

  let gerados = 0;
  let pulados = usuarios.length - pendentes.length;
  const erros: { user_id: string; erro: string }[] = [];

  for (const id of pendentes) {
    if (Date.now() - inicio > 100_000) break;
    try {
      await gerarPara(id, false);
      gerados++;
    } catch (e) {
      const mensagem = (e as Error).message;
      if (/posições para analisar/i.test(mensagem)) {
        pulados++;
      } else {
        console.error('analise lote', id, mensagem);
        erros.push({ user_id: id, erro: mensagem });
      }
    }
  }

  return json({ ok: true, usuarios: usuarios.length, gerados, pulados, erros });
}

// O token já foi validado por admin.auth.getUser; aqui só lemos o claim `aal`.
// Usuários com fator verificado só recebem dados da carteira em AAL2.
function jwtAal(token: string): string {
  try {
    const parte = token.split('.')[1] ?? '';
    const json = atob(parte.replace(/-/g, '+').replace(/_/g, '/'));
    const claims = JSON.parse(json) as { aal?: unknown };
    return typeof claims.aal === 'string' ? claims.aal : 'aal1';
  } catch {
    return 'aal1';
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors() });

  const cronSecret = (await getAppSecret('analises_secret')) ?? '';
  const segredo = req.headers.get('x-cron-secret') ?? '';
  const autorizacao = req.headers.get('authorization') ?? '';
  const token = autorizacao.replace(/^Bearer\s+/i, '');

  if (cronSecret && segredo === cronSecret) {
    try {
      return await gerarLote();
    } catch (e) {
      console.error('analise lote:', e);
      return json({ ok: false, erro: (e as Error).message }, 500);
    }
  }

  if (!token) return json({ erro: 'Não autenticado.' }, 401);

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return json({ erro: 'Sessão inválida. Entre de novo.' }, 401);

  const temFator = (data.user.factors ?? []).some(
    (f) => f.status === 'verified' && f.factor_type !== 'recovery_code',
  );
  if (temFator && jwtAal(token) !== 'aal2') {
    return json({ erro: 'Confirme o segundo fator antes de gerar a análise.' }, 403);
  }

  const { data: perfil, error: erroPerfil } = await admin
    .from('usuarios')
    .select('status')
    .eq('id', data.user.id)
    .maybeSingle();
  if (!erroPerfil && perfil?.status !== 'aprovado') {
    return json({ erro: 'Cadastro aguardando aprovação.' }, 403);
  }

  try {
    const analise = await gerarPara(data.user.id);
    return json(analise);
  } catch (e) {
    console.error('analise:', e);
    const status = e instanceof LimiteError ? e.status : 500;
    return json({ erro: (e as Error).message }, status);
  }
});
