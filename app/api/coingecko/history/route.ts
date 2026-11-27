import { NextResponse } from 'next/server';
import { historico } from '@/lib/coingecko';
import { usuarioDoRequest, dentroDoLimite } from '@/lib/api-auth';

const ID_VALIDO = /^[a-z0-9-]+$/i;
const DATA_VALIDA = /^\d{2}-\d{2}-\d{4}$/;

function diaReal(data: string): boolean {
  const [d, m, a] = data.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export async function GET(req: Request) {
  const userId = await usuarioDoRequest(req);
  if (!userId) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (!dentroDoLimite(userId)) return NextResponse.json({ error: 'Muitas requisições' }, { status: 429, headers: { 'Retry-After': '300' } });

  const url = new URL(req.url);
  const id = (url.searchParams.get('id') ?? '').trim();
  const data = (url.searchParams.get('date') ?? '').trim();

  if (!ID_VALIDO.test(id) || !DATA_VALIDA.test(data) || !diaReal(data)) {
    return NextResponse.json({ error: 'id ou date inválidos' }, { status: 400 });
  }

  try {
    const r = await historico(id, data);
    const texto = await r.text();

    if (!r.ok) {
      let msg = 'CoinGecko indisponível';
      try {
        const j = JSON.parse(texto);
        const st = j?.status ?? j?.error?.status;
        if (st?.error_code === 10012) msg = 'Histórico só está disponível nos últimos 365 dias no plano Demo.';
        else if (st?.error_message) msg = String(st.error_message).slice(0, 200);
      } catch {
        // mantém a mensagem padrão
      }
      return NextResponse.json({ error: msg }, { status: r.status });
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
