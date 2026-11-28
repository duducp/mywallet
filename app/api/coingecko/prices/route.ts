import { NextResponse } from 'next/server';
import { ID_COINGECKO, precos } from '@/lib/coingecko';
import { exigirUsuario, repassarCoinGecko } from '@/lib/api-auth';

export async function GET(req: Request) {
  const auth = await exigirUsuario(req);
  if (auth instanceof NextResponse) return auth;

  const ids = (new URL(req.url).searchParams.get('ids') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (!ids.length || ids.length > 250 || ids.some((id) => !ID_COINGECKO.test(id))) {
    return NextResponse.json({ error: 'ids inválidos' }, { status: 400 });
  }

  try {
    return await repassarCoinGecko(await precos(ids));
  } catch {
    return NextResponse.json({ error: 'CoinGecko indisponível' }, { status: 502 });
  }
}
