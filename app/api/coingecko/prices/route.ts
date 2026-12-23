import { erroJson } from '@/lib/api-auth';
import { ID_COINGECKO, precos, repassarCoinGecko, rotaCoinGecko } from '@/lib/coingecko';

export function GET(req: Request) {
  return rotaCoinGecko(req, async () => {
    const ids = (new URL(req.url).searchParams.get('ids') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!ids.length || ids.length > 250 || ids.some((id) => !ID_COINGECKO.test(id))) {
      return erroJson('ids inválidos', 400);
    }
    return repassarCoinGecko(await precos(ids));
  });
}
