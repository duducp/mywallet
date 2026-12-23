import { MOEDAS, escolherId } from './dominio/moedas.ts';

const BASE = 'https://api.coingecko.com/api/v3';

function chavePadrao(): string | null {
  return Deno.env.get('COINGECKO_API_KEY')?.trim() || null;
}

export function pegar(caminho: string, chave: string | null = chavePadrao()): Promise<Response> {
  return fetch(`${BASE}${caminho}`, {
    headers: chave ? { 'x-cg-demo-api-key': chave } : {},
  });
}

export function mercado(id: string, dias = 30, chave: string | null = chavePadrao()): Promise<Response> {
  return pegar(`/coins/${encodeURIComponent(id)}/market_chart?vs_currency=brl&days=${dias}`, chave);
}

export function buscar(termo: string, chave: string | null = chavePadrao()): Promise<Response> {
  return pegar(`/search?query=${encodeURIComponent(termo)}`, chave);
}

export async function resolverId(
  o: { coingecko_id: string | null; simbolo: string },
  chave: string | null = chavePadrao(),
): Promise<string | null> {
  if (o.coingecko_id) return o.coingecko_id;
  const simbolo = o.simbolo.toUpperCase();
  if (MOEDAS[simbolo]) return MOEDAS[simbolo].id;
  try {
    const r = await buscar(simbolo, chave);
    if (!r.ok) return null;
    return escolherId(await r.json(), simbolo);
  } catch {
    return null;
  }
}
