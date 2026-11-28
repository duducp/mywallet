'use client';

import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { FinancialEntry } from '@/lib/finance';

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
    todas.push(...(data ?? []).map((l) => ({ ...l, amount: Number(l.amount) })));
    if (!data || data.length < 1000) break;
  }
  return todas;
}
