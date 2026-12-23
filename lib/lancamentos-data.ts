import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { normalizarLancamento, type Cotacao, type Lancamento } from '@/lib/carteira';

// Busca TODOS os lançamentos (em páginas), porque o saldo depende do histórico inteiro.
export async function buscarLancamentos(cliente: SupabaseClient = supabase): Promise<Lancamento[]> {
  const todos: Lancamento[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await cliente
      .from('lancamentos').select('*')
      .order('created_at', { ascending: true }).order('id', { ascending: true })
      .range(de, de + 999);
    if (error) throw new Error(error.message);
    todos.push(...(data ?? []).map(normalizarLancamento));
    if (!data || data.length < 1000) break;
  }
  return todos;
}

export async function buscarCotacoes(cliente: SupabaseClient = supabase): Promise<Cotacao[]> {
  const { data, error } = await cliente
    .from('precos_mercado')
    .select('simbolo, preco_brl, atualizado_em, coingecko_id');
  if (error) throw new Error(error.message);
  return (data ?? []).map((g) => ({
    simbolo: g.simbolo,
    cotacao: Number(g.preco_brl),
    data_cotacao: String(g.atualizado_em ?? '').slice(0, 10),
    coingecko_id: g.coingecko_id,
  }));
}

/** Campos gravados de um lançamento; id, número e datas vêm do banco. */
export type RegistroLancamento = Omit<Lancamento, 'id' | 'numero' | 'created_at' | 'coingecko_id'> & {
  coingecko_id?: string | null;
};

/** Cria o lançamento ou, com `id`, atualiza o existente. */
export async function salvarLancamento(registro: RegistroLancamento, id?: string): Promise<void> {
  const { error } = id
    ? await supabase.from('lancamentos').update(registro).eq('id', id)
    : await supabase.from('lancamentos').insert(registro);
  if (error) throw new Error(error.message);
}

export async function apagarLancamento(id: string): Promise<void> {
  const { error } = await supabase.from('lancamentos').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/** O cache global de preços já tem esse ativo? */
export async function temPreco(simbolo: string): Promise<boolean> {
  const { data } = await supabase.from('precos_mercado').select('simbolo').eq('simbolo', simbolo).maybeSingle();
  return Boolean(data);
}
