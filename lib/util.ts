import { fetchComSessao } from '@/lib/api';

export const hoje = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export const fmtData = (d: string | null) => (d ? d.split('-').reverse().join('/') : '-');

export const fmtQtd = (n: number) =>
  Number(n.toFixed(8)).toLocaleString('pt-BR', { maximumFractionDigits: 8 });

// Usa a grafia que já existe (Binance e binance viram a mesma plataforma).
export function canonPlataforma(nome: string, existentes: string[]): string {
  const limpo = nome.trim().split(' ').filter(Boolean).join(' ');
  const igual = existentes.find((e) => e.toLowerCase() === limpo.toLowerCase());
  return igual ?? limpo;
}

// Lê um número digitado em formato brasileiro: aceita vírgula (3,5), ponto (3.5) e milhar (1.234,56).
export function lerNumero(v: string): number | null {
  const s = v.trim();
  if (s === '') return null;
  const normal = s.includes(',') ? s.split('.').join('').replace(',', '.') : s;
  const n = Number(normal);
  return Number.isFinite(n) ? n : null;
}

// Mostra um número no campo com vírgula decimal e sem zeros sobrando.
export function paraCampo(n: number): string {
  let s = Number(n).toFixed(8);
  while (s.endsWith('0')) s = s.slice(0, -1);
  if (s.endsWith('.')) s = s.slice(0, -1);
  return s.replace('.', ',');
}

// Deixa só dígitos, vírgula e ponto enquanto a pessoa digita.
export const soNumeros = (v: string) => v.replace(/[^0-9.,]/g, '');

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

export async function resolverId(o: { coingecko_id: string | null; simbolo: string }): Promise<string | null> {
  if (o.coingecko_id) return o.coingecko_id;
  const simbolo = o.simbolo.toUpperCase();
  if (MOEDAS[simbolo]) return MOEDAS[simbolo].id;
  try {
    const r = await fetchComSessao(`/api/coingecko/search?query=${encodeURIComponent(simbolo)}`);
    if (!r.ok) return null;
    return escolherId(await r.json(), simbolo);
  } catch {
    return null;
  }
}
