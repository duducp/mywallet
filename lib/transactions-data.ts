import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { normalizeTransaction, type Quote, type Transaction } from '@/lib/wallet';

// Busca TODOS os lançamentos (em páginas), porque o saldo depende do histórico inteiro.
export async function fetchTransactions(client: SupabaseClient = supabase): Promise<Transaction[]> {
  const everything: Transaction[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await client
      .from('lancamentos').select('*')
      .order('created_at', { ascending: true }).order('id', { ascending: true })
      .range(de, de + 999);
    if (error) throw new Error(error.message);
    everything.push(...(data ?? []).map(normalizeTransaction));
    if (!data || data.length < 1000) break;
  }
  return everything;
}

export async function fetchQuotes(client: SupabaseClient = supabase): Promise<Quote[]> {
  const { data, error } = await client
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
export type TransactionInput = Omit<Transaction, 'id' | 'numero' | 'created_at' | 'coingecko_id'> & {
  coingecko_id?: string | null;
};

/** Cria o lançamento ou, com `id`, atualiza o existente. */
export async function saveTransaction(record: TransactionInput, id?: string): Promise<void> {
  const { error } = id
    ? await supabase.from('lancamentos').update(record).eq('id', id)
    : await supabase.from('lancamentos').insert(record);
  if (error) throw new Error(error.message);
}

export async function deleteTransaction(id: string): Promise<void> {
  const { error } = await supabase.from('lancamentos').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/** O cache global de preços já tem esse ativo? */
export async function hasPrice(symbol: string): Promise<boolean> {
  const { data } = await supabase.from('precos_mercado').select('simbolo').eq('simbolo', symbol).maybeSingle();
  return Boolean(data);
}
