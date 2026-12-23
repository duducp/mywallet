import { NextResponse } from 'next/server';
import { jsonError } from '@/lib/api-auth';
import { coinGeckoError, history, COINGECKO_ID, coinGeckoRoute } from '@/lib/coingecko';

const VALID_DATE = /^\d{2}-\d{2}-\d{4}$/;

function isRealDay(data: string): boolean {
  const [d, m, a] = data.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function GET(req: Request) {
  return coinGeckoRoute(req, async () => {
    const url = new URL(req.url);
    const id = (url.searchParams.get('id') ?? '').trim();
    const data = (url.searchParams.get('date') ?? '').trim();

    if (!COINGECKO_ID.test(id) || !VALID_DATE.test(data) || !isRealDay(data)) {
      return jsonError('id ou date inválidos', 400);
    }

    const r = await history(id, data);
    const text = await r.text();
    if (!r.ok) return jsonError(coinGeckoError(text), r.status);

    const j = JSON.parse(text);
    const price = j?.market_data?.current_price?.brl;
    if (price == null || price <= 0) return jsonError('Cotação não encontrada para a data.', 404);
    return NextResponse.json({ preco: Number(price) });
  });
}
