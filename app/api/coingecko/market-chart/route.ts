import { NextResponse } from 'next/server';
import { ID_COINGECKO, mercado } from '@/lib/coingecko';
import { erroCoinGecko, exigirUsuario } from '@/lib/api-auth';
import type { PontoPreco } from '@/lib/historico-carteira';

const DIAS_VALIDOS = new Set([1, 7, 30, 90, 365]);
const TTL_MS = 10 * 60_000;
const MAX_ENTRADAS = 120;

// Cache em memória por instância: o gráfico pede a mesma série ao trocar de
// tela/período, e a CoinGecko tem limite de chamadas no plano Demo.
const cache = new Map<string, { expira: number; precos: PontoPreco[] }>();

export async function GET(req: Request) {
  const auth = await exigirUsuario(req);
  if (auth instanceof NextResponse) return auth;

  const url = new URL(req.url);
  const id = (url.searchParams.get('id') ?? '').trim();
  const dias = Number(url.searchParams.get('dias'));

  if (!ID_COINGECKO.test(id) || !DIAS_VALIDOS.has(dias)) {
    return NextResponse.json({ error: 'id ou dias inválidos' }, { status: 400 });
  }

  const chave = `${id}:${dias}`;
  const agora = Date.now();
  const emCache = cache.get(chave);
  if (emCache && emCache.expira > agora) {
    return NextResponse.json({ precos: emCache.precos }, { headers: { 'Cache-Control': 'private, max-age=300' } });
  }

  try {
    const r = await mercado(id, dias);
    if (!r.ok) {
      return NextResponse.json(
        { error: erroCoinGecko(await r.text(), 'Histórico indisponível na CoinGecko') },
        { status: r.status },
      );
    }

    const j = await r.json();
    const precos: PontoPreco[] = Array.isArray(j?.prices)
      ? j.prices
          .filter((p: unknown): p is [number, number] => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number(p[1]) > 0)
          .map((p: [number, number]) => [Number(p[0]), Number(p[1])])
      : [];

    if (precos.length < 2) {
      return NextResponse.json({ error: 'Histórico insuficiente para este ativo.' }, { status: 404 });
    }

    if (cache.size >= MAX_ENTRADAS) cache.clear();
    cache.set(chave, { expira: agora + TTL_MS, precos });

    return NextResponse.json({ precos }, { headers: { 'Cache-Control': 'private, max-age=300' } });
  } catch {
    return NextResponse.json({ error: 'CoinGecko indisponível' }, { status: 502 });
  }
}
