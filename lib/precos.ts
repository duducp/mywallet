import type { SupabaseClient } from '@supabase/supabase-js';

// Dispara a busca na CoinGecko e processa a resposta em passos curtos,
// evitando o timeout do PostgREST de uma chamada longa.
// Retorna a quantidade de preços gravados, 0 se a resposta ainda não chegou
// e -1 quando não há nenhum ativo com identificador para consultar.
export async function atualizarPrecosGlobais(cliente: SupabaseClient): Promise<number> {
  const { data: req, error } = await cliente.rpc('solicitar_precos_mercado');
  if (error) throw new Error(error.message);
  if (req == null) return -1;

  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const { data, error: e } = await cliente.rpc('processar_precos_mercado', { p_req: Number(req) });
    if (e) throw new Error(e.message);
    const n = Number(data ?? 0);
    if (n > 0) return n;
  }
  return 0;
}
