import { supabase } from '@/lib/supabase';

/** Chama uma Edge Function do Supabase com o JWT do usuário. */
export function callFunction(name: string, token: string): Promise<Response> {
  return fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
    },
  });
}

/** Mesma chamada, no cliente, com o token da sessão atual. */
export async function callFunctionWithSession(name: string): Promise<Response> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Sessão inválida. Entre de novo.');
  return callFunction(name, token);
}
