import { jsonError } from '@/lib/api-auth';
import { COINGECKO_ID, prices, forwardCoinGecko, coinGeckoRoute } from '@/lib/coingecko';

export function GET(req: Request) {
  return coinGeckoRoute(req, async () => {
    const ids = (new URL(req.url).searchParams.get('ids') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!ids.length || ids.length > 250 || ids.some((id) => !COINGECKO_ID.test(id))) {
      return jsonError('ids inválidos', 400);
    }
    return forwardCoinGecko(await prices(ids));
  });
}
