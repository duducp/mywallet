import { NextResponse } from 'next/server';
import { jsonError } from '@/lib/api-auth';
import { coinGeckoError, COINGECKO_ID, market, coinGeckoRoute } from '@/lib/coingecko';
import type { PricePoint } from '@/lib/wallet-history';

const VALID_DAYS = new Set([1, 7, 30, 90, 365]);
const TTL_MS = 10 * 60_000;
const MAX_ENTRIES = 120;

// Cache em memória por instância: o gráfico pede a mesma série ao trocar de
// tela/período, e a CoinGecko tem limite de chamadas no plano Demo.
const cache = new Map<string, { expiresAt: number; prices: PricePoint[] }>();

export function GET(req: Request) {
  return coinGeckoRoute(req, async () => {
    const url = new URL(req.url);
    const id = (url.searchParams.get('id') ?? '').trim();
    const days = Number(url.searchParams.get('days'));

    if (!COINGECKO_ID.test(id) || !VALID_DAYS.has(days)) return jsonError('id ou dias inválidos', 400);

    const itemKey = `${id}:${days}`;
    const now = Date.now();
    const cached = cache.get(itemKey);
    if (cached && cached.expiresAt > now) {
      return NextResponse.json({ precos: cached.prices }, { headers: { 'Cache-Control': 'private, max-age=300' } });
    }

    const r = await market(id, days);
    if (!r.ok) return jsonError(coinGeckoError(await r.text(), 'Histórico indisponível na CoinGecko'), r.status);

    const j = await r.json();
    const prices: PricePoint[] = Array.isArray(j?.prices)
      ? j.prices
          .filter((p: unknown): p is [number, number] => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number(p[1]) > 0)
          .map((p: [number, number]) => [Number(p[0]), Number(p[1])])
      : [];

    if (prices.length < 2) return jsonError('Histórico insuficiente para este ativo.', 404);

    if (cache.size >= MAX_ENTRIES) cache.clear();
    cache.set(itemKey, { expiresAt: now + TTL_MS, prices });

    return NextResponse.json({ precos: prices }, { headers: { 'Cache-Control': 'private, max-age=300' } });
  });
}
