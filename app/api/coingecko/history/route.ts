import { NextResponse } from 'next/server';
import { erroJson } from '@/lib/api-auth';
import { erroCoinGecko, historico, ID_COINGECKO, rotaCoinGecko } from '@/lib/coingecko';

const DATA_VALIDA = /^\d{2}-\d{2}-\d{4}$/;

function diaReal(data: string): boolean {
  const [d, m, a] = data.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function GET(req: Request) {
  return rotaCoinGecko(req, async () => {
    const url = new URL(req.url);
    const id = (url.searchParams.get('id') ?? '').trim();
    const data = (url.searchParams.get('date') ?? '').trim();

    if (!ID_COINGECKO.test(id) || !DATA_VALIDA.test(data) || !diaReal(data)) {
      return erroJson('id ou date inválidos', 400);
    }

    const r = await historico(id, data);
    const texto = await r.text();
    if (!r.ok) return erroJson(erroCoinGecko(texto), r.status);

    const j = JSON.parse(texto);
    const preco = j?.market_data?.current_price?.brl;
    if (preco == null || preco <= 0) return erroJson('Cotação não encontrada para a data.', 404);
    return NextResponse.json({ preco: Number(preco) });
  });
}
