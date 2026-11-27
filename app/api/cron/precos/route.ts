import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { precos } from '@/lib/coingecko';
import { MOEDAS } from '@/lib/util';

export const dynamic = 'force-dynamic';

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) {
    return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY não configurada.' }, { status: 503 });
  }

  const sb = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });

  // Auto-limite: se o cache foi atualizado há menos de 5 min, não chama a CoinGecko.
  const { data: ultimo } = await sb
    .from('precos_mercado')
    .select('atualizado_em')
    .order('atualizado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (ultimo?.atualizado_em) {
    const idade = Date.now() - new Date(ultimo.atualizado_em).getTime();
    if (idade < 5 * 60 * 1000) {
      return NextResponse.json({ ok: true, pulou: true, atualizado_em: ultimo.atualizado_em });
    }
  }

  const [lancs, cots] = await Promise.all([
    sb.from('lancamentos').select('simbolo, coingecko_id'),
    sb.from('cotacoes_atuais').select('simbolo, coingecko_id'),
  ]);
  if (lancs.error) return NextResponse.json({ error: lancs.error.message }, { status: 500 });

  const idsPorSimbolo = new Map<string, string>();
  for (const r of [...(lancs.data ?? []), ...(cots.data ?? [])]) {
    const simbolo = String(r.simbolo ?? '').toUpperCase();
    if (!simbolo) continue;
    const id = MOEDAS[simbolo]?.id ?? (r.coingecko_id ? String(r.coingecko_id) : null);
    if (id) idsPorSimbolo.set(simbolo, id);
  }

  const ids = [...new Set(idsPorSimbolo.values())];
  if (!ids.length) return NextResponse.json({ ok: true, atualizados: 0, motivo: 'nenhum ativo mapeado' });

  const porId = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 200) {
    const r = await precos(ids.slice(i, i + 200));
    if (!r.ok) return NextResponse.json({ error: `CoinGecko HTTP ${r.status}` }, { status: 502 });
    const j = await r.json();
    for (const [id, valor] of Object.entries(j as Record<string, { brl?: number }>)) {
      const preco = Number(valor?.brl);
      if (Number.isFinite(preco) && preco > 0) porId.set(id, preco);
    }
  }

  const agora = new Date().toISOString();
  const linhas = [...idsPorSimbolo.entries()]
    .filter(([, id]) => porId.has(id))
    .map(([simbolo, id]) => ({
      simbolo,
      coingecko_id: id,
      preco_brl: porId.get(id)!,
      atualizado_em: agora,
    }));

  if (!linhas.length) return NextResponse.json({ ok: true, atualizados: 0, motivo: 'sem preço retornado' });

  const { error } = await sb.from('precos_mercado').upsert(linhas, { onConflict: 'simbolo' });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, atualizados: linhas.length, simbolos: linhas.map((l) => l.simbolo) });
}
