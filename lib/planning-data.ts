import { supabase } from '@/lib/supabase';
import type { FinancialEntryInput } from '@/lib/finance-data';
import { clearFinanceCache } from '@/lib/finance-cache';
import { createMemoryCache } from '@/lib/memory-cache';
import { today } from '@/lib/format';
import { firstRecurrence, type Budgets, type Planning, type RecurringEntry } from '@/lib/planning';

const cache = createMemoryCache<Planning>(60_000);
export const readPlanningCache = cache.read;

let postedOn = '';
// Muda a cada limpeza. Resposta pedida antes dela pode ser de outra conta (ou
// anterior a uma gravação) e não pode entrar no cache.
let generation = 0;

const invalidate = () => {
  generation += 1;
  cache.clear();
};

export const clearPlanningCache = () => {
  invalidate();
  postedOn = '';
};

// Tabela ou função ausente: scripts/planning.sql ainda não rodou, então o app
// segue sem limites e sem repetição.
const MISSING = new Set(['42P01', '42883', 'PGRST202', 'PGRST205']);

/** Limites e repetições; `null` quando o banco ainda não tem as tabelas. */
export async function fetchPlanning(): Promise<Planning | null> {
  if (cache.fresh()) return cache.read();
  const started = generation;
  const [budgets, recurring] = await Promise.all([
    supabase.from('category_budgets').select('category, amount'),
    supabase.from('recurring_entries').select('*').order('next_on', { ascending: true }),
  ]);
  if (started !== generation) return fetchPlanning();
  const error = budgets.error ?? recurring.error;
  if (error) {
    if (MISSING.has(error.code)) return null;
    throw new Error(error.message);
  }
  const planning: Planning = {
    budgets: Object.fromEntries((budgets.data ?? []).map((row) => [row.category, Number(row.amount)])) as Budgets,
    recurring: (recurring.data ?? []).map((row) => ({ ...row, amount: Number(row.amount) }) as RecurringEntry),
  };
  cache.write(planning);
  return planning;
}

/**
 * Lança o que venceu até hoje, uma vez por dia e por conta. Falha não pode
 * impedir a leitura do extrato: a próxima carga tenta de novo.
 */
export async function postRecurringEntries(): Promise<void> {
  const day = today();
  if (postedOn === day) return;
  const started = generation;
  try {
    const { data, error } = await supabase.rpc('post_recurring_entries', { p_today: day });
    if (started !== generation || (error && !MISSING.has(error.code))) return;
    postedOn = day;
    if (data) invalidate();
  } catch {
    // Sem rede: fica para a próxima carga.
  }
}

async function write(operation: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await operation;
  if (error) throw new Error(error.message);
  invalidate();
}

export const saveBudget = (category: string, amount: number) =>
  write(supabase.from('category_budgets').upsert({ category, amount }, { onConflict: 'user_id,category' }));

export const deleteBudget = (category: string) =>
  write(supabase.from('category_budgets').delete().eq('category', category));

/** Repete todo mês, no mesmo dia, uma movimentação recém-gravada. */
export async function saveRecurringEntry({ occurred_on, ...entry }: FinancialEntryInput): Promise<void> {
  const next = firstRecurrence(occurred_on, today());
  await write(supabase.from('recurring_entries').insert({ ...entry, day: Number(occurred_on.slice(8)), next_on: next }));
  // Pode vencer hoje mesmo: a próxima carga do extrato precisa lançar.
  postedOn = '';
  clearFinanceCache();
}

export const updateRecurringAmount = (id: string, amount: number) =>
  write(supabase.from('recurring_entries').update({ amount }).eq('id', id));

export const deleteRecurringEntry = (id: string) =>
  write(supabase.from('recurring_entries').delete().eq('id', id));
