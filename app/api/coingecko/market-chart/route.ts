import { NextResponse } from 'next/server';
import { mercado } from '@/lib/coingecko';
import { usuarioDoRequest, dentroDoLimite } from '@/lib/api-auth';
import type { PontoPreco } from '@/lib/historico-carteira';

const ID_VALIDO = /^[a-z0-9-]+$/i;
const DIAS_VALIDOS = new Set([1, 7, 30, 90, 365]);
const TTL_MS = 10 * 60_000;
const MAX_ENTRADAS = 120;

// Cache em memória por instância: o gráfico pede a mesma série ao trocar de
// tela/período, e a CoinGecko tem limite de chamadas no plano Demo.
const cache = new Map<string, { expira: number; precos: PontoPreco[] }>();

export async function GET(req: Request) {
  const userId = await usuarioDoRequest(req);
  if (!userId) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (!dentroDoLimite(userId)) {
    return NextResponse.json({ error: 'Muitas requisições' }, { status: 429, headers: { 'Retry-After': '300' } });
  }

  const url = new URL(req.url);
  const id = (url.searchParams.get('id') ?? '').trim();
  const dias = Number(url.searchParams.get('dias'));

  if (!ID_VALIDO.test(id) || !DIAS_VALIDOS.has(dias)) {
    return NextResponse.json({ error: 'id ou dias inválidos' }, { status: 400 });
  }

  const chave = `${id}:${dias}`;
  const agora = Date.now();
  const emCache = cache.get(chave);
  if (emCache && emCache.expira > agora) {
    return NextResponse.json({ precos: emCache.precos }, { headers: { 'Cache-Control': 'private, max-age=300' } });
  }

  try {
    const r = await mercado(id, dias);
    if (!r.ok) {
      const texto = await r.text();
      let mensagem = 'Histórico indisponível na CoinGecko';
      try {
        const j = JSON.parse(texto);
        const st = j?.status ?? j?.error?.status;
        if (st?.error_code === 10012) mensagem = 'Histórico só está disponível nos últimos 365 dias no plano Demo.';
        else if (st?.error_message) mensagem = String(st.error_message).slice(0, 200);
      } catch {
        // mantém a mensagem padrão
      }
      return NextResponse.json({ error: mensagem }, { status: r.status });
    }

    const j = await r.json();
    const precos: PontoPreco[] = Array.isArray(j?.prices)
      ? j.prices
          .filter((p: unknown): p is [number, number] => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number(p[1]) > 0)
          .map((p: [number, number]) => [Number(p[0]), Number(p[1])])
      : [];

    if (precos.length < 2) {
      return NextResponse.json({ error: 'Histórico insuficiente para este ativo.' }, { status: 404 });
    }

    if (cache.size >= MAX_ENTRADAS) cache.clear();
    cache.set(chave, { expira: agora + TTL_MS, precos });

    return NextResponse.json({ precos }, { headers: { 'Cache-Control': 'private, max-age=300' } });
  } catch {
    return NextResponse.json({ error: 'CoinGecko indisponível' }, { status: 502 });
  }
}
