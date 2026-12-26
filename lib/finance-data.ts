import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { cryptoCashEntry, type FinancialEntry } from '@/lib/finance';
import { clearFinanceCache } from '@/lib/finance-cache';

const normalize = (row: Record<string, unknown>): FinancialEntry => ({
  ...(row as unknown as FinancialEntry),
  amount: Number(row.amount),
});

// Compras e vendas de cripto pagas ou recebidas por uma conta em reais.
async function fetchCryptoCash(client: SupabaseClient): Promise<FinancialEntry[]> {
  const entries: FinancialEntry[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await client
      .from('lancamentos').select('id, tipo, simbolo, conta, data, valor, taxa, created_at')
      .not('conta', 'is', null)
      .order('id', { ascending: true })
      .range(de, de + 999);
    // Coluna ausente: scripts/crypto-account.sql ainda não rodou, então nada tem conta.
    if (error?.code === '42703') return [];
    if (error) throw new Error(error.message);
    for (const row of data ?? []) {
      const entry = cryptoCashEntry({ ...row, valor: Number(row.valor), taxa: Number(row.taxa ?? 0) });
      if (entry) entries.push(entry);
    }
    if (!data || data.length < 1000) break;
  }
  return entries;
}

/**
 * Todas as movimentações, da mais recente para a mais antiga: as gravadas e as
 * derivadas dos lançamentos de cripto com conta.
 */
export async function fetchFinancialEntries(client: SupabaseClient = supabase): Promise<FinancialEntry[]> {
  const [saved, crypto] = await Promise.all([fetchSavedEntries(client), fetchCryptoCash(client)]);
  if (!crypto.length) return saved;
  return [...saved, ...crypto].sort(
    (a, b) => b.occurred_on.localeCompare(a.occurred_on) || b.created_at.localeCompare(a.created_at),
  );
}

// O resumo do mês precisa do histórico completo, então busca em páginas.
async function fetchSavedEntries(client: SupabaseClient): Promise<FinancialEntry[]> {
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
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  const crypto = await fetchCryptoCash(client).catch(() => []);
  const accounts = [...(data ?? []), ...crypto]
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
