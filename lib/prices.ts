import { callFunction, callFunctionWithSession } from '@/lib/functions';

// Atualização de preços via Edge Function `precos` (Supabase).
// O token do usuário limita a atualização aos ativos da carteira dele.
export async function updatePrices(token: string): Promise<number> {
  const r = await callFunction('precos', token);
  const j = await r.json();
  if (!r.ok) throw new Error(j.erro ?? 'Não consegui atualizar os preços.');
  return Number(j.atualizados ?? 0);
}

/** No cliente: atualiza os preços com a sessão atual, sem esperar o retorno. */
export function updatePricesInBackground(): void {
  void callFunctionWithSession('precos').catch(() => {
    // O cron de 5 min cobre a falha; o lançamento já foi salvo.
  });
}
