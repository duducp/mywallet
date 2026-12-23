import { NextResponse } from 'next/server';
import { jsonError, requireUser } from '@/lib/api-auth';
// Direto do módulo puro: '@/lib/util' arrastaria o cliente Supabase do browser.
import { COINS, pickId } from '@/supabase/functions/_shared/domain/coins';

const BASE = 'https://api.coingecko.com/api/v3';

/** Ids aceitos nos endpoints públicos da CoinGecko (ex.: bitcoin, usd-coin). */
export const COINGECKO_ID = /^[a-z0-9-]+$/i;

function buildHeaders(): Record<string, string> {
  const apiKey = process.env.COINGECKO_API_KEY?.trim();
  return apiKey ? { 'x-cg-demo-api-key': apiKey } : {};
}

function fetchPath(path: string): Promise<Response> {
  return fetch(`${BASE}${path}`, { headers: buildHeaders(), cache: 'no-store' });
}

export function prices(ids: string[]): Promise<Response> {
  const list = [...new Set(ids)].map(encodeURIComponent).join(',');
  return fetchPath(`/simple/price?ids=${list}&vs_currencies=brl&include_24hr_change=true`);
}

export function fetchData(searchTerm: string): Promise<Response> {
  return fetchPath(`/search?query=${encodeURIComponent(searchTerm)}`);
}

export function history(id: string, data: string): Promise<Response> {
  return fetchPath(`/coins/${encodeURIComponent(id)}/history?date=${encodeURIComponent(data)}&localization=false`);
}

export function market(id: string, days = 30): Promise<Response> {
  return fetchPath(`/coins/${encodeURIComponent(id)}/market_chart?vs_currency=brl&days=${days}`);
}

// Versão de servidor: fala com a CoinGecko direto, levando a API key.
export async function resolveIdOnServer(o: { coingecko_id: string | null; symbol: string }): Promise<string | null> {
  if (o.coingecko_id) return o.coingecko_id;
  const symbol = o.symbol.toUpperCase();
  if (COINS[symbol]) return COINS[symbol].id;
  try {
    const r = await fetchData(symbol);
    if (!r.ok) return null;
    return pickId(await r.json(), symbol);
  } catch {
    return null;
  }
}

/**
 * Casca das rotas /api/coingecko/*: exige o usuário (com limite) e transforma
 * qualquer exceção da chamada em 502.
 */
export async function coinGeckoRoute(req: Request, responder: () => Promise<Response>): Promise<Response> {
  const auth = await requireUser(req);
  if (auth instanceof NextResponse) return auth;
  try {
    return await responder();
  } catch {
    return jsonError('CoinGecko indisponível', 502);
  }
}

/** Encaminha a resposta da CoinGecko preservando status e content-type. */
export async function forwardCoinGecko(r: Response): Promise<NextResponse> {
  return new NextResponse(await r.text(), {
    status: r.status,
    headers: { 'content-type': r.headers.get('content-type') ?? 'application/json' },
  });
}

/** Mensagem amigável para os erros de histórico da CoinGecko. */
export function coinGeckoError(text: string, fallback = 'CoinGecko indisponível'): string {
  try {
    const j = JSON.parse(text);
    const st = j?.status ?? j?.error?.status;
    if (st?.error_code === 10012) return 'Histórico só está disponível nos últimos 365 dias no plano Demo.';
    if (st?.error_message) return String(st.error_message).slice(0, 200);
  } catch {
    // mantém a mensagem padrão
  }
  return fallback;
}
