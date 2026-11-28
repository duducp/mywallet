-- Controle financeiro (entradas e saídas), separado de public.lancamentos.
-- Rode depois de scripts/usuarios.sql e scripts/mfa-rls.sql.
-- Idempotente: pode ser reaplicado.

create table if not exists public.financial_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  type text not null check (type in ('income', 'expense')),
  description text not null check (char_length(description) between 1 and 120),
  category text not null,
  account text,
  amount numeric(14, 2) not null check (amount > 0),
  occurred_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists financial_entries_user_date_idx
  on public.financial_entries (user_id, occurred_on desc, created_at desc);

alter table public.financial_entries enable row level security;

drop policy if exists "financial_entries_select_own" on public.financial_entries;
create policy "financial_entries_select_own" on public.financial_entries
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "financial_entries_insert_own" on public.financial_entries;
create policy "financial_entries_insert_own" on public.financial_entries
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "financial_entries_update_own" on public.financial_entries;
create policy "financial_entries_update_own" on public.financial_entries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "financial_entries_delete_own" on public.financial_entries;
create policy "financial_entries_delete_own" on public.financial_entries
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- RESTRICTIVE: somam em AND com as permissivas acima.
drop policy if exists "requires_approval" on public.financial_entries;
create policy "requires_approval" on public.financial_entries
  as restrictive for all to authenticated
  using (public.usuario_aprovado())
  with check (public.usuario_aprovado());

drop policy if exists "requires_mfa" on public.financial_entries;
create policy "requires_mfa" on public.financial_entries
  as restrictive for all to authenticated
  using ((select public.mfa_ok()))
  with check ((select public.mfa_ok()));

-- Realtime: DELETE exige replica identity full.
alter publication supabase_realtime add table public.financial_entries;
alter table public.financial_entries replica identity full;
