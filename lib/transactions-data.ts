import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { clearFinanceCache } from '@/lib/finance-cache';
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

type WriteError = { code?: string; message: string };

/** `conta` e `transferencia_id` só existem depois de scripts/crypto-account.sql. */
const isMissingColumn = (e: WriteError) => e.code === '42703' || e.code === 'PGRST204';

// Lançamento pago por uma conta também muda o dinheiro: os dois lados precisam
// buscar de novo, e o realtime não alcança telas desmontadas.
async function write(operation: PromiseLike<{ error: WriteError | null }>): Promise<void> {
  const { error } = await operation;
  if (error) {
    throw new Error(isMissingColumn(error)
      ? 'Falta preparar o banco: rode scripts/crypto-account.sql no Supabase para usar conta e transferência em cripto.'
      : error.message);
  }
  clearFinanceCache();
}

/**
 * Cria os lançamentos numa única inserção: troca e transferência gravam as
 * duas pontas ou nenhuma.
 */
export function createTransactions(records: TransactionInput[]): Promise<void> {
  return write(supabase.from('lancamentos').insert(records));
}

export function updateTransaction(id: string, record: TransactionInput): Promise<void> {
  return write(supabase.from('lancamentos').update(record).eq('id', id));
}

/** Apaga o lançamento; numa transferência, apaga as duas pontas. */
export function deleteTransaction(id: string, transferId?: string | null): Promise<void> {
  const rows = supabase.from('lancamentos').delete();
  return write(transferId ? rows.eq('transferencia_id', transferId) : rows.eq('id', id));
}

/** O cache global de preços já tem esse ativo? */
export async function hasPrice(symbol: string): Promise<boolean> {
  const { data } = await supabase.from('precos_mercado').select('simbolo').eq('simbolo', symbol).maybeSingle();
  return Boolean(data);
}
