import { fetchComSessao } from '@/lib/api';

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

export { MOEDAS, escolherId } from '@/supabase/functions/_shared/dominio/moedas';
import { MOEDAS, escolherId } from '@/supabase/functions/_shared/dominio/moedas';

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
