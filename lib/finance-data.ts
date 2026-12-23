import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { FinancialEntry } from '@/lib/finance';
import { clearFinanceCache } from '@/lib/finance-cache';

const normalize = (row: Record<string, unknown>): FinancialEntry => ({
  ...(row as unknown as FinancialEntry),
  amount: Number(row.amount),
});

// O resumo do mês precisa do histórico completo, então busca em páginas.
export async function fetchFinancialEntries(client: SupabaseClient = supabase): Promise<FinancialEntry[]> {
  const allItems: FinancialEntry[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await client
      .from('financial_entries').select('*')
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false })
      .range(de, de + 999);
    if (error) throw new Error(error.message);
    allItems.push(...(data ?? []).map(normalize));
    if (!data || data.length < 1000) break;
  }
  return allItems;
}

/** Uma movimentação isolada: o formulário de edição não precisa da lista inteira. */
export async function fetchFinancialEntry(id: string, client: SupabaseClient = supabase): Promise<FinancialEntry | null> {
  const { data, error } = await client
    .from('financial_entries').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? normalize(data) : null;
}

/** Contas já usadas, para as sugestões do formulário. */
export async function fetchFinancialAccounts(client: SupabaseClient = supabase): Promise<string[]> {
  const { data, error } = await client
    .from('financial_entries').select('account, account_to')
    .limit(500);
  if (error) throw new Error(error.message);
  const accounts = (data ?? [])
    .flatMap((row) => [row.account, row.account_to])
    .filter((account): account is string => typeof account === 'string' && account.trim() !== '');
  return [...new Set(accounts)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Campos gravados de uma movimentação; id e created_at vêm do banco. */
export type FinancialEntryInput = Omit<FinancialEntry, 'id' | 'created_at' | 'account_to'> & {
  account_to?: string | null;
};

// Toda escrita limpa o cache: a próxima tela (Home, Carteira) precisa buscar
// de novo, e o realtime não alcança telas desmontadas.
async function write<T>(operation: PromiseLike<{ error: { message: string } | null; data?: T }>) {
  const { error } = await operation;
  if (error) throw new Error(error.message);
  clearFinanceCache();
}

/** Cria a movimentação ou, com `id`, atualiza a existente. */
export function saveFinancialEntry(payloadData: FinancialEntryInput, id?: string): Promise<void> {
  return write(id
    ? supabase.from('financial_entries').update(payloadData).eq('id', id)
    : supabase.from('financial_entries').insert(payloadData));
}

export function updateFinancialEntryDescription(id: string, description: string): Promise<void> {
  return write(supabase.from('financial_entries').update({ description }).eq('id', id));
}

export function deleteFinancialEntry(id: string): Promise<void> {
  return write(supabase.from('financial_entries').delete().eq('id', id));
}
