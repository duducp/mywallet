import { fetchPath, resolveId } from '../_shared/coingecko.ts';
import { admin, getAppSecret } from '../_shared/supabase.ts';
import { cors, json } from '../_shared/http.ts';

type Row = { simbolo: string; coingecko_id: string | null };

async function userSymbols(userId: string): Promise<Row[]> {
  const { data, error } = await admin
    .from('lancamentos')
    .select('simbolo, coingecko_id')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  const map = new Map<string, string | null>();
  for (const l of data ?? []) {
    const s = String(l.simbolo).toUpperCase();
    const id = l.coingecko_id ? String(l.coingecko_id) : null;
    if (!map.has(s) || (!map.get(s) && id)) map.set(s, id);
  }
  return [...map.entries()].map(([symbol, coingecko_id]) => ({ simbolo: symbol, coingecko_id }));
}

async function allSymbols(): Promise<Row[]> {
  const [tx, prices] = await Promise.all([
    admin.from('lancamentos').select('simbolo, coingecko_id'),
    admin.from('precos_mercado').select('simbolo, coingecko_id'),
  ]);
  if (tx.error) throw new Error(tx.error.message);

  const map = new Map<string, string | null>();
  for (const l of [...(tx.data ?? []), ...(prices.data ?? [])]) {
    const s = String(l.simbolo).toUpperCase();
    const id = l.coingecko_id ? String(l.coingecko_id) : null;
    if (!map.has(s) || (!map.get(s) && id)) map.set(s, id);
  }
  return [...map.entries()].map(([symbol, coingecko_id]) => ({ simbolo: symbol, coingecko_id }));
}

async function refresh(userId: string | null) {
  const apiKey = await getAppSecret('coingecko_api_key');
  const rows = userId ? await userSymbols(userId) : await allSymbols();
  if (!rows.length) return { ok: true, atualizados: 0 };

  if (userId) {
    // Evita chamadas repetidas em sequência: se todos os símbolos já têm preço
    // recente, devolve o cache em vez de bater na CoinGecko de novo.
    const { data: currentItems } = await admin
      .from('precos_mercado')
      .select('simbolo, atualizado_em')
      .in('simbolo', rows.map((l) => l.simbolo));
    const recent = (currentItems ?? []).filter((p) => Date.now() - new Date(String(p.atualizado_em)).getTime() < 30_000);
    if (recent.length === rows.length) return { ok: true, atualizados: 0 };
  }

  const bySymbol = new Map<string, string | null>();
  for (const l of rows) bySymbol.set(l.simbolo, l.coingecko_id);

  for (const [symbol, id] of bySymbol) {
    if (id) continue;
    const resolved = await resolveId({ coingecko_id: null, symbol }, apiKey);
    if (resolved) bySymbol.set(symbol, resolved);
  }

  const ids = [...new Set([...bySymbol.values()].filter(Boolean))] as string[];
  if (!ids.length) return { ok: true, atualizados: 0 };

  const r = await fetchPath(`/simple/price?ids=${ids.map(encodeURIComponent).join(',')}&vs_currencies=brl`, apiKey);
  if (!r.ok) {
    const detail = await r.text();
    console.error('precos CoinGecko', r.status, detail.slice(0, 200));
    throw new Error('A CoinGecko está indisponível agora.');
  }
  const reply = await r.json() as Record<string, { brl?: number }>;

  const now = new Date().toISOString();
  const upserts: { simbolo: string; coingecko_id: string; preco_brl: number; atualizado_em: string }[] = [];
  const uncovered: { simbolo: string; coingecko_id: string }[] = [];

  for (const [symbol, id] of bySymbol) {
    if (!id) continue;
    const price = Number(reply[id]?.brl);
    if (!Number.isFinite(price) || price <= 0) continue;
    upserts.push({ simbolo: symbol, coingecko_id: id, preco_brl: price, atualizado_em: now });
    uncovered.push({ simbolo: symbol, coingecko_id: id });
  }

  if (upserts.length) {
    const { error } = await admin.from('precos_mercado').upsert(upserts, { onConflict: 'simbolo' });
    if (error) {
      console.error('precos salvar:', error.message);
      throw new Error('Não consegui salvar os preços agora.');
    }
  }

  // Ajuda lançamentos antigos que ainda estão sem coingecko_id.
  for (const d of uncovered) {
    let queryString = admin
      .from('lancamentos')
      .update({ coingecko_id: d.coingecko_id })
      .eq('simbolo', d.simbolo)
      .is('coingecko_id', null);
    if (userId) queryString = queryString.eq('user_id', userId);
    await queryString;
  }

  return { ok: true, atualizados: upserts.length };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors() });

  const secret = req.headers.get('x-cron-secret') ?? '';
  const expected = (await getAppSecret('precos_secret')) ?? '';
  const authorization = req.headers.get('authorization') ?? '';
  const token = authorization.replace(/^Bearer\s+/i, '');

  try {
    if (expected && secret === expected) {
      return json(await refresh(null));
    }

    if (!token) return json({ erro: 'Não autenticado.' }, 401);
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return json({ erro: 'Sessão inválida.' }, 401);

    return json(await refresh(data.user.id));
  } catch (e) {
    console.error('precos:', e);
    return json({ erro: 'Não consegui atualizar os preços agora. Tente de novo.' }, 500);
  }
});
