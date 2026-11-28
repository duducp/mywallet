import { MOEDAS, escolherId } from '@/lib/util';

const BASE = 'https://api.coingecko.com/api/v3';

/** Ids aceitos nos endpoints públicos da CoinGecko (ex.: bitcoin, usd-coin). */
export const ID_COINGECKO = /^[a-z0-9-]+$/i;

function cabecalhos(): Record<string, string> {
  const chave = process.env.COINGECKO_API_KEY?.trim();
  return chave ? { 'x-cg-demo-api-key': chave } : {};
}

function pegar(caminho: string): Promise<Response> {
  return fetch(`${BASE}${caminho}`, { headers: cabecalhos(), cache: 'no-store' });
}

export function precos(ids: string[]): Promise<Response> {
  const lista = [...new Set(ids)].map(encodeURIComponent).join(',');
  return pegar(`/simple/price?ids=${lista}&vs_currencies=brl&include_24hr_change=true`);
}

export function buscar(termo: string): Promise<Response> {
  return pegar(`/search?query=${encodeURIComponent(termo)}`);
}

export function historico(id: string, data: string): Promise<Response> {
  return pegar(`/coins/${encodeURIComponent(id)}/history?date=${encodeURIComponent(data)}&localization=false`);
}

export function mercado(id: string, dias = 30): Promise<Response> {
  return pegar(`/coins/${encodeURIComponent(id)}/market_chart?vs_currency=brl&days=${dias}`);
}

// Versão de servidor: fala com a CoinGecko direto, levando a API key.
export async function resolverIdNoServidor(o: { coingecko_id: string | null; simbolo: string }): Promise<string | null> {
  if (o.coingecko_id) return o.coingecko_id;
  const simbolo = o.simbolo.toUpperCase();
  if (MOEDAS[simbolo]) return MOEDAS[simbolo].id;
  try {
    const r = await buscar(simbolo);
    if (!r.ok) return null;
    return escolherId(await r.json(), simbolo);
  } catch {
    return null;
  }
}
