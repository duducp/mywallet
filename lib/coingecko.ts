import { NextResponse } from 'next/server';
import { erroJson, exigirUsuario } from '@/lib/api-auth';
// Direto do módulo puro: '@/lib/util' arrastaria o cliente Supabase do browser.
import { MOEDAS, escolherId } from '@/supabase/functions/_shared/dominio/moedas';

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

/**
 * Casca das rotas /api/coingecko/*: exige o usuário (com limite) e transforma
 * qualquer exceção da chamada em 502.
 */
export async function rotaCoinGecko(req: Request, responder: () => Promise<Response>): Promise<Response> {
  const auth = await exigirUsuario(req);
  if (auth instanceof NextResponse) return auth;
  try {
    return await responder();
  } catch {
    return erroJson('CoinGecko indisponível', 502);
  }
}

/** Encaminha a resposta da CoinGecko preservando status e content-type. */
export async function repassarCoinGecko(r: Response): Promise<NextResponse> {
  return new NextResponse(await r.text(), {
    status: r.status,
    headers: { 'content-type': r.headers.get('content-type') ?? 'application/json' },
  });
}

/** Mensagem amigável para os erros de histórico da CoinGecko. */
export function erroCoinGecko(texto: string, padrao = 'CoinGecko indisponível'): string {
  try {
    const j = JSON.parse(texto);
    const st = j?.status ?? j?.error?.status;
    if (st?.error_code === 10012) return 'Histórico só está disponível nos últimos 365 dias no plano Demo.';
    if (st?.error_message) return String(st.error_message).slice(0, 200);
  } catch {
    // mantém a mensagem padrão
  }
  return padrao;
}
