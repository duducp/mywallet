import { createClient } from 'npm:@supabase/supabase-js@2';

export const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

// Segredos ficam criptografados no Vault; a RPC é exclusiva da service role.
export async function getAppSecret(nome: string): Promise<string | null> {
  const { data, error } = await admin.rpc('get_app_secret', { p_nome: nome });
  if (error) {
    console.error('get_app_secret', nome, error.message);
    return null;
  }
  return typeof data === 'string' ? data : null;
}
