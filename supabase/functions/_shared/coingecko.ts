const BASE = 'https://api.coingecko.com/api/v3';

export const MOEDAS: Record<string, { id: string; nome: string }> = {
  BTC: { id: 'bitcoin', nome: 'Bitcoin' },
  ETH: { id: 'ethereum', nome: 'Ethereum' },
  SOL: { id: 'solana', nome: 'Solana' },
  USDT: { id: 'tether', nome: 'Tether' },
  XAUT: { id: 'tether-gold', nome: 'Tether Gold' },
  USDC: { id: 'usd-coin', nome: 'USD Coin' },
  BNB: { id: 'binancecoin', nome: 'BNB' },
  XRP: { id: 'ripple', nome: 'XRP' },
  ADA: { id: 'cardano', nome: 'Cardano' },
  DOGE: { id: 'dogecoin', nome: 'Dogecoin' },
  DOT: { id: 'polkadot', nome: 'Polkadot' },
  LTC: { id: 'litecoin', nome: 'Litecoin' },
  LINK: { id: 'chainlink', nome: 'Chainlink' },
  AVAX: { id: 'avalanche-2', nome: 'Avalanche' },
  TRX: { id: 'tron', nome: 'TRON' },
  SHIB: { id: 'shiba-inu', nome: 'Shiba Inu' },
};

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
    const j = await r.json();
    const achado = (j.coins ?? []).find((c: { symbol?: string }) => c.symbol?.toUpperCase() === simbolo);
    return achado?.id ?? null;
  } catch {
    return null;
  }
}
