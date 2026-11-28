import { NextResponse } from 'next/server';
import { ID_COINGECKO, historico } from '@/lib/coingecko';
import { erroCoinGecko, exigirUsuario } from '@/lib/api-auth';

const DATA_VALIDA = /^\d{2}-\d{2}-\d{4}$/;

function diaReal(data: string): boolean {
  const [d, m, a] = data.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export async function GET(req: Request) {
  const auth = await exigirUsuario(req);
  if (auth instanceof NextResponse) return auth;

  const url = new URL(req.url);
  const id = (url.searchParams.get('id') ?? '').trim();
  const data = (url.searchParams.get('date') ?? '').trim();

  if (!ID_COINGECKO.test(id) || !DATA_VALIDA.test(data) || !diaReal(data)) {
    return NextResponse.json({ error: 'id ou date inválidos' }, { status: 400 });
  }

  try {
    const r = await historico(id, data);
    const texto = await r.text();

    if (!r.ok) {
      return NextResponse.json({ error: erroCoinGecko(texto) }, { status: r.status });
    }

    const j = JSON.parse(texto);
    const preco = j?.market_data?.current_price?.brl;
    if (preco == null || preco <= 0) {
      return NextResponse.json({ error: 'Cotação não encontrada para a data.' }, { status: 404 });
    }
    return NextResponse.json({ preco: Number(preco) });
  } catch {
    return NextResponse.json({ error: 'CoinGecko indisponível' }, { status: 502 });
  }
}
