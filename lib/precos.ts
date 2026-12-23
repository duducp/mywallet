import { chamarFuncao, chamarFuncaoDaSessao } from '@/lib/funcoes';

// Atualização de preços via Edge Function `precos` (Supabase).
// O token do usuário limita a atualização aos ativos da carteira dele.
export async function atualizarPrecos(token: string): Promise<number> {
  const r = await chamarFuncao('precos', token);
  const j = await r.json();
  if (!r.ok) throw new Error(j.erro ?? 'Não consegui atualizar os preços.');
  return Number(j.atualizados ?? 0);
}

/** No cliente: atualiza os preços com a sessão atual, sem esperar o retorno. */
export function atualizarPrecosEmSegundoPlano(): void {
  void chamarFuncaoDaSessao('precos').catch(() => {
    // O cron de 5 min cobre a falha; o lançamento já foi salvo.
  });
}
