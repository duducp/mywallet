import { COINS, pickId } from './domain/coins.ts';

const BASE = 'https://api.coingecko.com/api/v3';

function defaultKey(): string | null {
  return Deno.env.get('COINGECKO_API_KEY')?.trim() || null;
}

export function fetchPath(path: string, apiKey: string | null = defaultKey()): Promise<Response> {
  return fetch(`${BASE}${path}`, {
    headers: apiKey ? { 'x-cg-demo-api-key': apiKey } : {},
  });
}

export function market(id: string, days = 30, apiKey: string | null = defaultKey()): Promise<Response> {
  return fetchPath(`/coins/${encodeURIComponent(id)}/market_chart?vs_currency=brl&days=${days}`, apiKey);
}

export function fetchData(searchTerm: string, apiKey: string | null = defaultKey()): Promise<Response> {
  return fetchPath(`/search?query=${encodeURIComponent(searchTerm)}`, apiKey);
}

export async function resolveId(
  o: { coingecko_id: string | null; symbol: string },
  apiKey: string | null = defaultKey(),
): Promise<string | null> {
  if (o.coingecko_id) return o.coingecko_id;
  const symbol = o.symbol.toUpperCase();
  if (COINS[symbol]) return COINS[symbol].id;
  try {
    const r = await fetchData(symbol, apiKey);
    if (!r.ok) return null;
    return pickId(await r.json(), symbol);
  } catch {
    return null;
  }
}
