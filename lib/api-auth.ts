import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const LIMITE = 60;
const JANELA_MS = 5 * 60_000;

// Best-effort por instância da função serverless; a autenticação é a barreira
// principal. Evita rajadas simples de um mesmo usuário.
const janelas = new Map<string, { inicio: number; total: number }>();

/** Corpo de erro único das rotas da API: o cliente sempre lê `erro`. */
export function erroJson(erro: string, status: number, headers?: HeadersInit): NextResponse {
  return NextResponse.json({ erro }, { status, headers });
}

/** Cliente Supabase que age como o usuário do token (RLS aplicada). */
function clienteDoUsuario(token: string): SupabaseClient {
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
export async function autenticar(req: Request): Promise<{ userId: string; token: string; sb: SupabaseClient } | null> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  const sb = clienteDoUsuario(token);
  const { data, error } = await sb.auth.getUser(token);
  return error || !data.user ? null : { userId: data.user.id, token, sb };
}

// Aprovação muda raramente (admin aprova/revoga); 60 s por instância poupa uma
// consulta por requisição de preço sem atrasar muito uma revogação.
const APROVACAO_TTL_MS = 60_000;
const aprovacoes = new Map<string, { expira: number; liberado: boolean }>();

/**
 * Cadastro aprovado? Mesma regra da RLS restritiva (`usuario_aprovado()`).
 * Só a tabela ausente (código publicado antes de scripts/usuarios.sql) libera;
 * qualquer outro erro nega, sem guardar no cache, para não abrir o acesso
 * numa falha passageira do banco.
 */
export async function acessoLiberado(sb: SupabaseClient, uid: string): Promise<boolean> {
  const salvo = aprovacoes.get(uid);
  if (salvo && salvo.expira > Date.now()) return salvo.liberado;
  const { data, error } = await sb.from('usuarios').select('status').eq('id', uid).maybeSingle();
  if (error) return error.code === '42P01' || error.code === 'PGRST205';
  const liberado = data?.status === 'aprovado';
  aprovacoes.set(uid, { expira: Date.now() + APROVACAO_TTL_MS, liberado });
  return liberado;
}

function dentroDoLimite(userId: string): boolean {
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
 * Autentica a requisição, exige cadastro aprovado e aplica o limite por
 * usuário. Devolve a resposta de erro pronta ou o id do usuário liberado.
 */
export async function exigirUsuario(req: Request): Promise<{ userId: string } | NextResponse> {
  const sessao = await autenticar(req);
  if (!sessao) return erroJson('Não autenticado', 401);
  if (!(await acessoLiberado(sessao.sb, sessao.userId))) return erroJson('Cadastro aguardando aprovação.', 403);
  if (!dentroDoLimite(sessao.userId)) return erroJson('Muitas requisições', 429, { 'Retry-After': '300' });
  return { userId: sessao.userId };
}
