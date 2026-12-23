import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const CHAVE_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(
  URL_SUPABASE,
  CHAVE_SUPABASE,
  // `passkey` já vem habilitado por padrão no SDK atual; a flag fica pela
  // compatibilidade com o piso ^2.116.0. `recoveryCodes` ainda é experimental.
  { auth: { experimental: { passkey: true, recoveryCodes: true } } }
);

// Cliente descartável para conferir a senha atual sem substituir a sessão
// principal (que pode estar em AAL2 por causa do segundo fator).
export function criarClienteVerificacao() {
  return createClient(URL_SUPABASE, CHAVE_SUPABASE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
