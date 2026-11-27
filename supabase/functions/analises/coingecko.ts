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

function cabecalhos(): Record<string, string> {
  const chave = Deno.env.get('COINGECKO_API_KEY')?.trim();
  return chave ? { 'x-cg-demo-api-key': chave } : {};
}

function pegar(caminho: string): Promise<Response> {
  return fetch(`${BASE}${caminho}`, { headers: cabecalhos() });
}

export function mercado(id: string, dias = 30): Promise<Response> {
  return pegar(`/coins/${encodeURIComponent(id)}/market_chart?vs_currency=brl&days=${dias}`);
}

export function buscar(termo: string): Promise<Response> {
  return pegar(`/search?query=${encodeURIComponent(termo)}`);
}

export async function resolverId(o: { coingecko_id: string | null; simbolo: string }): Promise<string | null> {
  if (o.coingecko_id) return o.coingecko_id;
  const simbolo = o.simbolo.toUpperCase();
  if (MOEDAS[simbolo]) return MOEDAS[simbolo].id;
  try {
    const r = await buscar(simbolo);
    if (!r.ok) return null;
    const j = await r.json();
    const achado = (j.coins ?? []).find((c: { symbol?: string }) => c.symbol?.toUpperCase() === simbolo);
    return achado?.id ?? null;
  } catch {
    return null;
  }
}
