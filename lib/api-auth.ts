import { createClient } from '@supabase/supabase-js';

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
