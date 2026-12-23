import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const LIMIT = 60;
const WINDOW_MS = 5 * 60_000;

// Best-effort por instância da função serverless; a autenticação é a barreira
// principal. Evita rajadas simples de um mesmo usuário.
const windows = new Map<string, { startsAt: number; total: number }>();

/** Corpo de erro único das rotas da API: o cliente sempre lê `erro`. */
export function jsonError(error: string, status: number, headers?: HeadersInit): NextResponse {
  return NextResponse.json({ erro: error }, { status, headers });
}

/** Cliente Supabase que age como o usuário do token (RLS aplicada). */
function userClient(token: string): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

/** Valida o Bearer do Supabase e devolve o cliente do usuário, ou null. */
export async function authenticate(req: Request): Promise<{ userId: string; token: string; sb: SupabaseClient } | null> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  const sb = userClient(token);
  const { data, error } = await sb.auth.getUser(token);
  return error || !data.user ? null : { userId: data.user.id, token, sb };
}

// Aprovação muda raramente (admin aprova/revoga); 60 s por instância poupa uma
// consulta por requisição de preço sem atrasar muito uma revogação.
const APPROVAL_TTL_MS = 60_000;
const approvals = new Map<string, { expiresAt: number; allowed: boolean }>();

/**
 * Cadastro aprovado? Mesma regra da RLS restritiva (`usuario_aprovado()`).
 * Só a tabela ausente (código publicado antes de scripts/users.sql) libera;
 * qualquer outro erro nega, sem guardar no cache, para não abrir o acesso
 * numa falha passageira do banco.
 */
export async function hasAccess(sb: SupabaseClient, uid: string): Promise<boolean> {
  const savedValue = approvals.get(uid);
  if (savedValue && savedValue.expiresAt > Date.now()) return savedValue.allowed;
  const { data, error } = await sb.from('usuarios').select('status').eq('id', uid).maybeSingle();
  if (error) return error.code === '42P01' || error.code === 'PGRST205';
  const allowed = data?.status === 'aprovado';
  approvals.set(uid, { expiresAt: Date.now() + APPROVAL_TTL_MS, allowed });
  return allowed;
}

function withinLimit(userId: string): boolean {
  const now = Date.now();
  const current = windows.get(userId);
  if (!current || now - current.startsAt > WINDOW_MS) {
    windows.set(userId, { startsAt: now, total: 1 });
    return true;
  }
  if (current.total >= LIMIT) return false;
  current.total += 1;
  return true;
}

/**
 * Autentica a requisição, exige cadastro aprovado e aplica o limite por
 * usuário. Devolve a resposta de erro pronta ou o id do usuário liberado.
 */
export async function requireUser(req: Request): Promise<{ userId: string } | NextResponse> {
  const session = await authenticate(req);
  if (!session) return jsonError('Não autenticado', 401);
  if (!(await hasAccess(session.sb, session.userId))) return jsonError('Cadastro aguardando aprovação.', 403);
  if (!withinLimit(session.userId)) return jsonError('Muitas requisições', 429, { 'Retry-After': '300' });
  return { userId: session.userId };
}
