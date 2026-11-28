import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const LIMITE = 60;
const JANELA_MS = 5 * 60_000;

// Best-effort por instância da função serverless; a autenticação é a barreira
// principal. Evita rajadas simples de um mesmo usuário.
const janelas = new Map<string, { inicio: number; total: number }>();

export async function usuarioDoRequest(req: Request): Promise<string | null> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;

  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const { data, error } = await sb.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

export function dentroDoLimite(userId: string): boolean {
  const agora = Date.now();
  const atual = janelas.get(userId);
  if (!atual || agora - atual.inicio > JANELA_MS) {
    janelas.set(userId, { inicio: agora, total: 1 });
    return true;
  }
  if (atual.total >= LIMITE) return false;
  atual.total += 1;
  return true;
}

/**
 * Autentica a requisição e aplica o limite por usuário. Devolve a resposta de
 * erro pronta ou o id do usuário liberado.
 */
export async function exigirUsuario(req: Request): Promise<{ userId: string } | NextResponse> {
  const userId = await usuarioDoRequest(req);
  if (!userId) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (!dentroDoLimite(userId)) {
    return NextResponse.json(
      { error: 'Muitas requisições' },
      { status: 429, headers: { 'Retry-After': '300' } },
    );
  }
  return { userId };
}

/** Encaminha a resposta da CoinGecko preservando status e content-type. */
export async function repassarCoinGecko(r: Response): Promise<NextResponse> {
  return new NextResponse(await r.text(), {
    status: r.status,
    headers: { 'content-type': r.headers.get('content-type') ?? 'application/json' },
  });
}

/** Mensagem amigável para os erros de histórico da CoinGecko. */
export function erroCoinGecko(texto: string, padrao = 'CoinGecko indisponível'): string {
  try {
    const j = JSON.parse(texto);
    const st = j?.status ?? j?.error?.status;
    if (st?.error_code === 10012) return 'Histórico só está disponível nos últimos 365 dias no plano Demo.';
    if (st?.error_message) return String(st.error_message).slice(0, 200);
  } catch {
    // mantém a mensagem padrão
  }
  return padrao;
}
