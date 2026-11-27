import { createClient } from 'npm:@supabase/supabase-js@2';

const BASE = 'https://api.coingecko.com/api/v3';

const MOEDAS: Record<string, string> = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  SOL: 'solana',
  USDT: 'tether',
  XAUT: 'tether-gold',
  USDC: 'usd-coin',
  BNB: 'binancecoin',
  XRP: 'ripple',
  ADA: 'cardano',
  DOGE: 'dogecoin',
  DOT: 'polkadot',
  LTC: 'litecoin',
  LINK: 'chainlink',
  AVAX: 'avalanche-2',
  TRX: 'tron',
  SHIB: 'shiba-inu',
};

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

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

async function getAppSecret(nome: string): Promise<string | null> {
  const { data, error } = await admin.rpc('get_app_secret', { p_nome: nome });
  if (error) {
    console.error('get_app_secret', nome, error.message);
    return null;
  }
  return typeof data === 'string' ? data : null;
}

function pegar(caminho: string, chave: string | null): Promise<Response> {
  return fetch(`${BASE}${caminho}`, {
    headers: chave ? { 'x-cg-demo-api-key': chave } : {},
  });
}

async function resolverId(simbolo: string, atual: string | null, chave: string | null): Promise<string | null> {
  if (atual) return atual;
  const s = simbolo.toUpperCase();
  if (MOEDAS[s]) return MOEDAS[s];
  try {
    const r = await pegar(`/search?query=${encodeURIComponent(s)}`, chave);
    if (!r.ok) return null;
    const j = await r.json();
    const achado = (j.coins ?? []).find((c: { symbol?: string }) => c.symbol?.toUpperCase() === s);
    return achado?.id ?? null;
  } catch {
    return null;
  }
}

type Linha = { simbolo: string; coingecko_id: string | null };

async function simbolosDoUsuario(userId: string): Promise<Linha[]> {
  const { data, error } = await admin
    .from('lancamentos')
    .select('simbolo, coingecko_id')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  const mapa = new Map<string, string | null>();
  for (const l of data ?? []) {
    const s = String(l.simbolo).toUpperCase();
    const id = l.coingecko_id ? String(l.coingecko_id) : null;
    if (!mapa.has(s) || (!mapa.get(s) && id)) mapa.set(s, id);
  }
  return [...mapa.entries()].map(([simbolo, coingecko_id]) => ({ simbolo, coingecko_id }));
}

async function todosOsSimbolos(): Promise<Linha[]> {
  const [lanc, precos] = await Promise.all([
    admin.from('lancamentos').select('simbolo, coingecko_id'),
    admin.from('precos_mercado').select('simbolo, coingecko_id'),
  ]);
  if (lanc.error) throw new Error(lanc.error.message);

  const mapa = new Map<string, string | null>();
  for (const l of [...(lanc.data ?? []), ...(precos.data ?? [])]) {
    const s = String(l.simbolo).toUpperCase();
    const id = l.coingecko_id ? String(l.coingecko_id) : null;
    if (!mapa.has(s) || (!mapa.get(s) && id)) mapa.set(s, id);
  }
  return [...mapa.entries()].map(([simbolo, coingecko_id]) => ({ simbolo, coingecko_id }));
}

async function atualizar(userId: string | null) {
  const chave = await getAppSecret('coingecko_api_key');
  const linhas = userId ? await simbolosDoUsuario(userId) : await todosOsSimbolos();
  if (!linhas.length) return { ok: true, atualizados: 0 };

  if (userId) {
    // Evita chamadas repetidas em sequência: se todos os símbolos já têm preço
    // recente, devolve o cache em vez de bater na CoinGecko de novo.
    const { data: atuais } = await admin
      .from('precos_mercado')
      .select('simbolo, atualizado_em')
      .in('simbolo', linhas.map((l) => l.simbolo));
    const recentes = (atuais ?? []).filter((p) => Date.now() - new Date(String(p.atualizado_em)).getTime() < 30_000);
    if (recentes.length === linhas.length) return { ok: true, atualizados: 0 };
  }

  const porSimbolo = new Map<string, string | null>();
  for (const l of linhas) porSimbolo.set(l.simbolo, l.coingecko_id);

  for (const [simbolo, id] of porSimbolo) {
    if (id) continue;
    const resolvido = await resolverId(simbolo, null, chave);
    if (resolvido) porSimbolo.set(simbolo, resolvido);
  }

  const ids = [...new Set([...porSimbolo.values()].filter(Boolean))] as string[];
  if (!ids.length) return { ok: true, atualizados: 0 };

  const r = await pegar(`/simple/price?ids=${ids.map(encodeURIComponent).join(',')}&vs_currencies=brl`, chave);
  if (!r.ok) {
    const detalhe = await r.text();
    console.error('precos CoinGecko', r.status, detalhe.slice(0, 200));
    throw new Error('A CoinGecko está indisponível agora.');
  }
  const resposta = await r.json() as Record<string, { brl?: number }>;

  const agora = new Date().toISOString();
  const upserts: { simbolo: string; coingecko_id: string; preco_brl: number; atualizado_em: string }[] = [];
  const descobertos: { simbolo: string; coingecko_id: string }[] = [];

  for (const [simbolo, id] of porSimbolo) {
    if (!id) continue;
    const preco = Number(resposta[id]?.brl);
    if (!Number.isFinite(preco) || preco <= 0) continue;
    upserts.push({ simbolo, coingecko_id: id, preco_brl: preco, atualizado_em: agora });
    descobertos.push({ simbolo, coingecko_id: id });
  }

  if (upserts.length) {
    const { error } = await admin.from('precos_mercado').upsert(upserts, { onConflict: 'simbolo' });
    if (error) {
      console.error('precos salvar:', error.message);
      throw new Error('Não consegui salvar os preços agora.');
    }
  }

  // Ajuda lançamentos antigos que ainda estão sem coingecko_id.
  for (const d of descobertos) {
    let consulta = admin
      .from('lancamentos')
      .update({ coingecko_id: d.coingecko_id })
      .eq('simbolo', d.simbolo)
      .is('coingecko_id', null);
    if (userId) consulta = consulta.eq('user_id', userId);
    await consulta;
  }

  return { ok: true, atualizados: upserts.length };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors() });

  const segredo = req.headers.get('x-cron-secret') ?? '';
  const esperado = (await getAppSecret('precos_secret')) ?? '';
  const autorizacao = req.headers.get('authorization') ?? '';
  const token = autorizacao.replace(/^Bearer\s+/i, '');

  try {
    if (esperado && segredo === esperado) {
      return json(await atualizar(null));
    }

    if (!token) return json({ erro: 'Não autenticado.' }, 401);
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return json({ erro: 'Sessão inválida.' }, 401);

    return json(await atualizar(data.user.id));
  } catch (e) {
    console.error('precos:', e);
    return json({ erro: 'Não consegui atualizar os preços agora. Tente de novo.' }, 500);
  }
});
