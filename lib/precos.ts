import { chamarFuncao } from '@/lib/funcoes';

// Atualização de preços via Edge Function `precos` (Supabase).
// O token do usuário limita a atualização aos ativos da carteira dele.
export async function atualizarPrecos(token: string): Promise<number> {
  const r = await chamarFuncao('precos', token);
  const j = await r.json();
  if (!r.ok) throw new Error(j.erro ?? 'Não consegui atualizar os preços.');
  return Number(j.atualizados ?? 0);
}
