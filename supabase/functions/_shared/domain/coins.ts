// Módulo puro compartilhado entre o app (Next) e as Edge Functions (Deno).
// Não importe nada aqui: o Deno exige extensão .ts e o Next usa o alias @/.

export const COINS: Record<string, { id: string; name: string }> = {
  BTC: { id: 'bitcoin', name: 'Bitcoin' },
  ETH: { id: 'ethereum', name: 'Ethereum' },
  SOL: { id: 'solana', name: 'Solana' },
  USDT: { id: 'tether', name: 'Tether' },
  XAUT: { id: 'tether-gold', name: 'Tether Gold' },
  USDC: { id: 'usd-coin', name: 'USD Coin' },
  BNB: { id: 'binancecoin', name: 'BNB' },
  XRP: { id: 'ripple', name: 'XRP' },
  ADA: { id: 'cardano', name: 'Cardano' },
  DOGE: { id: 'dogecoin', name: 'Dogecoin' },
  DOT: { id: 'polkadot', name: 'Polkadot' },
  LTC: { id: 'litecoin', name: 'Litecoin' },
  LINK: { id: 'chainlink', name: 'Chainlink' },
  AVAX: { id: 'avalanche-2', name: 'Avalanche' },
  TRX: { id: 'tron', name: 'TRON' },
  SHIB: { id: 'shiba-inu', name: 'Shiba Inu' },
};

type CoinGeckoSearch = { coins?: { id?: string; symbol?: string }[] };

// Extrai o id da moeda cujo símbolo bate exatamente (ex.: BTC -> bitcoin).
export function pickId(json: CoinGeckoSearch, symbol: string): string | null {
  const match = (json.coins ?? []).find((c) => c.symbol?.toUpperCase() === symbol);
  return match?.id ?? null;
}
