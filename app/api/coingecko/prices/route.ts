import { NextResponse } from 'next/server';
import { precos } from '@/lib/coingecko';
import { usuarioDoRequest, dentroDoLimite } from '@/lib/api-auth';

const ID_VALIDO = /^[a-z0-9-]+$/i;

export async function GET(req: Request) {
  const userId = await usuarioDoRequest(req);
  if (!userId) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (!dentroDoLimite(userId)) return NextResponse.json({ error: 'Muitas requisições' }, { status: 429, headers: { 'Retry-After': '300' } });

  const ids = (new URL(req.url).searchParams.get('ids') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (!ids.length || ids.length > 250 || ids.some((id) => !ID_VALIDO.test(id))) {
    return NextResponse.json({ error: 'ids inválidos' }, { status: 400 });
  }

  try {
    const r = await precos(ids);
    return new NextResponse(await r.text(), {
      status: r.status,
      headers: { 'content-type': r.headers.get('content-type') ?? 'application/json' },
    });
  } catch {
    return NextResponse.json({ error: 'CoinGecko indisponível' }, { status: 502 });
  }
}
