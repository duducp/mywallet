import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { FinancialEntry } from '@/lib/finance';
import { clearFinanceCache } from '@/lib/finance-cache';

const normalizar = (linha: Record<string, unknown>): FinancialEntry => ({
  ...(linha as unknown as FinancialEntry),
  amount: Number(linha.amount),
});

// O resumo do mês precisa do histórico completo, então busca em páginas.
export async function fetchFinancialEntries(cliente: SupabaseClient = supabase): Promise<FinancialEntry[]> {
  const todas: FinancialEntry[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await cliente
      .from('financial_entries').select('*')
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false })
      .range(de, de + 999);
    if (error) throw new Error(error.message);
    todas.push(...(data ?? []).map(normalizar));
    if (!data || data.length < 1000) break;
  }
  return todas;
}

/** Uma movimentação isolada: o formulário de edição não precisa da lista inteira. */
export async function fetchFinancialEntry(id: string, cliente: SupabaseClient = supabase): Promise<FinancialEntry | null> {
  const { data, error } = await cliente
    .from('financial_entries').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? normalizar(data) : null;
}

/** Contas já usadas, para as sugestões do formulário. */
export async function fetchFinancialAccounts(cliente: SupabaseClient = supabase): Promise<string[]> {
  const { data, error } = await cliente
    .from('financial_entries').select('account, account_to')
    .limit(500);
  if (error) throw new Error(error.message);
  const contas = (data ?? [])
    .flatMap((linha) => [linha.account, linha.account_to])
    .filter((conta): conta is string => typeof conta === 'string' && conta.trim() !== '');
  return [...new Set(contas)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Campos gravados de uma movimentação; id e created_at vêm do banco. */
export type FinancialEntryInput = Omit<FinancialEntry, 'id' | 'created_at' | 'account_to'> & {
  account_to?: string | null;
};

// Toda escrita limpa o cache: a próxima tela (Home, Carteira) precisa buscar
// de novo, e o realtime não alcança telas desmontadas.
async function gravar<T>(operacao: PromiseLike<{ error: { message: string } | null; data?: T }>) {
  const { error } = await operacao;
  if (error) throw new Error(error.message);
  clearFinanceCache();
}

/** Cria a movimentação ou, com `id`, atualiza a existente. */
export function saveFinancialEntry(dados: FinancialEntryInput, id?: string): Promise<void> {
  return gravar(id
    ? supabase.from('financial_entries').update(dados).eq('id', id)
    : supabase.from('financial_entries').insert(dados));
}

export function updateFinancialEntryDescription(id: string, description: string): Promise<void> {
  return gravar(supabase.from('financial_entries').update({ description }).eq('id', id));
}

export function deleteFinancialEntry(id: string): Promise<void> {
  return gravar(supabase.from('financial_entries').delete().eq('id', id));
}
