import { erroJson } from '@/lib/api-auth';
import { buscar, repassarCoinGecko, rotaCoinGecko } from '@/lib/coingecko';

const MAX_TERMO = 100;

export function GET(req: Request) {
  return rotaCoinGecko(req, async () => {
    const termo = (new URL(req.url).searchParams.get('query') ?? '').trim();
    if (!termo || termo.length > MAX_TERMO) return erroJson('query inválida', 400);
    return repassarCoinGecko(await buscar(termo));
  });
}
