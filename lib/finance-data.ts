'use client';

import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { FinancialEntry } from '@/lib/finance';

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
