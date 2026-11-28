import { NextResponse } from 'next/server';
import { buscar } from '@/lib/coingecko';
import { exigirUsuario, repassarCoinGecko } from '@/lib/api-auth';

const MAX_TERMO = 100;

export async function GET(req: Request) {
  const auth = await exigirUsuario(req);
  if (auth instanceof NextResponse) return auth;

  const termo = (new URL(req.url).searchParams.get('query') ?? '').trim();

  if (!termo || termo.length > MAX_TERMO) {
    return NextResponse.json({ error: 'query inválida' }, { status: 400 });
  }

  try {
    return await repassarCoinGecko(await buscar(termo));
  } catch {
    return NextResponse.json({ error: 'CoinGecko indisponível' }, { status: 502 });
  }
}
