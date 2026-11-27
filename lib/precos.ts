// Atualização de preços via Edge Function `precos` (Supabase).
// O token do usuário limita a atualização aos ativos da carteira dele.
export async function atualizarPrecos(token: string): Promise<number> {
  const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/precos`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
    },
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.erro ?? 'Não consegui atualizar os preços.');
  return Number(j.atualizados ?? 0);
}
