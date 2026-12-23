import { fetchComSessao } from '@/lib/api';

// Usa a grafia que já existe (Binance e binance viram a mesma plataforma).
export function canonicalPlatform(name: string, existingValues: string[]): string {
  const clean = name.trim().split(' ').filter(Boolean).join(' ');
  const same = existingValues.find((e) => e.toLowerCase() === clean.toLowerCase());
  return same ?? clean;
}

// Lê um número digitado em formato brasileiro: aceita vírgula (3,5), ponto (3.5) e milhar (1.234,56).
export function parseNumber(v: string): number | null {
  const s = v.trim();
  if (s === '') return null;
  const normal = s.includes(',') ? s.split('.').join('').replace(',', '.') : s;
  const n = Number(normal);
  return Number.isFinite(n) ? n : null;
}

// Mostra um número no campo com vírgula decimal e sem zeros sobrando.
export function toFieldValue(n: number): string {
  let s = Number(n).toFixed(8);
  while (s.endsWith('0')) s = s.slice(0, -1);
  if (s.endsWith('.')) s = s.slice(0, -1);
  return s.replace('.', ',');
}

// Deixa só dígitos, vírgula e ponto enquanto a pessoa digita.
export const onlyNumbers = (v: string) => v.replace(/[^0-9.,]/g, '');

export { COINS, pickId } from '@/supabase/functions/_shared/domain/coins';
import { COINS, pickId } from '@/supabase/functions/_shared/domain/coins';

export async function resolveId(o: { coingecko_id: string | null; symbol: string }): Promise<string | null> {
  if (o.coingecko_id) return o.coingecko_id;
  const symbol = o.symbol.toUpperCase();
  if (COINS[symbol]) return COINS[symbol].id;
  try {
    const r = await fetchComSessao(`/api/coingecko/search?query=${encodeURIComponent(symbol)}`);
    if (!r.ok) return null;
    return pickId(await r.json(), symbol);
  } catch {
    return null;
  }
}
