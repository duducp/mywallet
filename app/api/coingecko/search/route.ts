import { jsonError } from '@/lib/api-auth';
import { fetchData, forwardCoinGecko, coinGeckoRoute } from '@/lib/coingecko';

const MAX_TERM = 100;

export function GET(req: Request) {
  return coinGeckoRoute(req, async () => {
    const searchTerm = (new URL(req.url).searchParams.get('query') ?? '').trim();
    if (!searchTerm || searchTerm.length > MAX_TERM) return jsonError('query inválida', 400);
    return forwardCoinGecko(await fetchData(searchTerm));
  });
}
