-- Persiste a última análise de mercado por usuário.

create table if not exists public.analises_mercado (
  user_id uuid primary key references auth.users(id) on delete cascade,
  analise jsonb not null,
  gerado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.analises_mercado enable row level security;

drop policy if exists "ver propria analise" on public.analises_mercado;
create policy "ver propria analise" on public.analises_mercado
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "criar propria analise" on public.analises_mercado;
drop policy if exists "editar propria analise" on public.analises_mercado;

-- O cliente só lê. Quem grava é a Edge Function `analises`, com service role.
revoke all on public.analises_mercado from anon;
revoke insert, update, delete, truncate, references, trigger on public.analises_mercado from authenticated;
grant select on public.analises_mercado to authenticated;
