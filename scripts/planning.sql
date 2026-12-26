-- Planejamento do dinheiro: limite mensal por categoria e movimentações que
-- se repetem todo mês. Rode depois de scripts/finance.sql e
-- scripts/transfers.sql, antes do deploy. Idempotente: pode ser reaplicado.

create table if not exists public.category_budgets (
  user_id uuid not null default auth.uid(),
  category text not null,
  amount numeric(14, 2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  primary key (user_id, category)
);

-- Modelo da movimentação; cada vencimento vira uma linha comum em
-- financial_entries, que pode ser editada ou apagada à parte.
create table if not exists public.recurring_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  type text not null check (type in ('income', 'expense', 'transfer')),
  description text not null check (char_length(description) between 1 and 120),
  category text not null,
  account text,
  account_to text,
  amount numeric(14, 2) not null check (amount > 0),
  -- Dia escolhido; em mês mais curto vale o último dia.
  day smallint not null check (day between 1 and 31),
  -- Próximo vencimento ainda não lançado.
  next_on date not null,
  created_at timestamptz not null default now(),
  constraint recurring_entries_transfer_accounts check (
    type <> 'transfer'
    or (account is not null and account_to is not null and account <> account_to)
  )
);

create index if not exists recurring_entries_user_next_idx
  on public.recurring_entries (user_id, next_on);

do $$
declare
  t text;
begin
  foreach t in array array['category_budgets', 'recurring_entries'] loop
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists "own_rows" on public.%I', t);
    execute format(
      'create policy "own_rows" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);

    -- RESTRICTIVE: somam em AND com a permissiva acima.
    execute format('drop policy if exists "requires_approval" on public.%I', t);
    execute format(
      'create policy "requires_approval" on public.%I as restrictive for all to authenticated
         using (public.usuario_aprovado())
         with check (public.usuario_aprovado())', t);

    execute format('drop policy if exists "requires_mfa" on public.%I', t);
    execute format(
      'create policy "requires_mfa" on public.%I as restrictive for all to authenticated
         using ((select public.mfa_ok()))
         with check ((select public.mfa_ok()))', t);
  end loop;
end;
$$;

-- Lança os vencimentos até hoje da própria pessoa. O app chama ao abrir.
-- SECURITY INVOKER: valem as políticas RLS de quem chama. O lock da linha e o
-- avanço de next_on na mesma transação impedem lançar duas vezes com duas
-- telas abertas; apagar uma movimentação lançada não a traz de volta.
create or replace function public.post_recurring_entries(p_today date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item public.recurring_entries;
  due date;
  next_month date;
  posted integer := 0;
  -- A data vem do aparelho (o banco está em UTC); um relógio adiantado não
  -- pode lançar meses futuros.
  last_day date := least(p_today, current_date + 1);
begin
  for item in
    select * from public.recurring_entries
    where user_id = auth.uid() and next_on <= last_day
    for update
  loop
    due := item.next_on;
    while due <= last_day loop
      insert into public.financial_entries
        (type, description, category, account, account_to, amount, occurred_on)
      values
        (item.type, item.description, item.category, item.account, item.account_to, item.amount, due);
      posted := posted + 1;

      next_month := (date_trunc('month', due) + interval '1 month')::date;
      due := least(
        next_month + (item.day - 1),
        (next_month + interval '1 month' - interval '1 day')::date
      );
    end loop;
    update public.recurring_entries set next_on = due where id = item.id;
  end loop;
  return posted;
end;
$$;

revoke all on function public.post_recurring_entries(date) from public, anon;
grant execute on function public.post_recurring_entries(date) to authenticated;

-- A API do Supabase guarda o schema em cache.
notify pgrst, 'reload schema';
