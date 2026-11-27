import { NextResponse } from 'next/server';
import { buscar } from '@/lib/coingecko';
import { usuarioDoRequest, dentroDoLimite } from '@/lib/api-auth';

const MAX_TERMO = 100;

export async function GET(req: Request) {
  const userId = await usuarioDoRequest(req);
  if (!userId) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (!dentroDoLimite(userId)) return NextResponse.json({ error: 'Muitas requisições' }, { status: 429, headers: { 'Retry-After': '300' } });

  const termo = (new URL(req.url).searchParams.get('query') ?? '').trim();

  if (!termo || termo.length > MAX_TERMO) {
    return NextResponse.json({ error: 'query inválida' }, { status: 400 });
  }

  try {
    const r = await buscar(termo);
    return new NextResponse(await r.text(), {
      status: r.status,
      headers: { 'content-type': r.headers.get('content-type') ?? 'application/json' },
    });
  } catch {
    return NextResponse.json({ error: 'CoinGecko indisponível' }, { status: 502 });
  }
}
