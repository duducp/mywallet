// Módulo puro compartilhado entre o app (Next) e as Edge Functions (Deno).
// Não importe nada aqui: o Deno exige extensão .ts e o Next usa o alias @/.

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

type BuscaCoinGecko = { coins?: { id?: string; symbol?: string }[] };

// Extrai o id da moeda cujo símbolo bate exatamente (ex.: BTC -> bitcoin).
export function escolherId(json: BuscaCoinGecko, simbolo: string): string | null {
  const achado = (json.coins ?? []).find((c) => c.symbol?.toUpperCase() === simbolo);
  return achado?.id ?? null;
}
