-- Aprovação de cadastros + administração de usuários.
-- Rode uma vez no SQL Editor do Supabase ANTES de publicar o app.

create table if not exists public.usuarios (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  nome text not null default '',
  sobrenome text not null default '',
  status text not null default 'pendente'
    check (status in ('pendente', 'aprovado', 'rejeitado')),
  admin boolean not null default false,
  criado_em timestamptz not null default now(),
  aprovado_em timestamptz,
  aprovado_por uuid references auth.users(id)
);

alter table public.usuarios enable row level security;

-- Funções de apoio (security definer para não recursar na RLS).
create or replace function public.e_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.usuarios
    where id = auth.uid() and admin
  );
$$;

create or replace function public.usuario_aprovado()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.usuarios
    where id = auth.uid() and status = 'aprovado'
  );
$$;

revoke execute on function public.e_admin() from public, anon;
revoke execute on function public.usuario_aprovado() from public, anon;
grant execute on function public.e_admin() to authenticated;
grant execute on function public.usuario_aprovado() to authenticated;

-- Cada usuário vê a própria linha; admin vê todas.
drop policy if exists "usuarios_leitura" on public.usuarios;
create policy "usuarios_leitura" on public.usuarios
  for select to authenticated
  using (id = (select auth.uid()) or public.e_admin());

grant select on public.usuarios to authenticated;
-- Sem escrita direta: status/admin só mudam pela RPC security definer.
revoke insert, update, delete on public.usuarios from anon, authenticated;

-- Trigger: cria a linha no cadastro e sincroniza e-mail/nome.
create or replace function public.sincronizar_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.usuarios (id, email, nome, sobrenome, status)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'nome', ''),
    coalesce(new.raw_user_meta_data ->> 'sobrenome', ''),
    'pendente'
  )
  on conflict (id) do update set
    email = excluded.email,
    nome = case when excluded.nome <> '' then excluded.nome else public.usuarios.nome end,
    sobrenome = case when excluded.sobrenome <> '' then excluded.sobrenome else public.usuarios.sobrenome end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.sincronizar_usuario();

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of email, raw_user_meta_data on auth.users
  for each row execute function public.sincronizar_usuario();

-- Backfill: contas atuais entram aprovadas.
insert into public.usuarios (id, email, nome, sobrenome, status)
select
  id,
  coalesce(email, ''),
  coalesce(raw_user_meta_data ->> 'nome', ''),
  coalesce(raw_user_meta_data ->> 'sobrenome', ''),
  'aprovado'
from auth.users
on conflict (id) do nothing;

-- RPC de aprovação.
create or replace function public.definir_status_usuario(p_uid uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin boolean;
begin
  if not public.e_admin() then
    raise exception 'Apenas administradores podem alterar o acesso.';
  end if;
  if p_status not in ('pendente', 'aprovado', 'rejeitado') then
    raise exception 'Status inválido.';
  end if;

  select admin into v_admin from public.usuarios where id = p_uid;
  if not found then
    raise exception 'Usuário não encontrado.';
  end if;
  if p_uid = auth.uid() and p_status <> 'aprovado' then
    raise exception 'Você não pode revogar o próprio acesso.';
  end if;
  if v_admin and p_uid <> auth.uid() and p_status <> 'aprovado' then
    raise exception 'Não é possível revogar outro administrador.';
  end if;

  update public.usuarios
  set status = p_status,
      aprovado_em = case when p_status = 'aprovado' then now() else null end,
      aprovado_por = case when p_status = 'aprovado' then auth.uid() else null end
  where id = p_uid;
end;
$$;

revoke execute on function public.definir_status_usuario(uuid, text) from public, anon;
grant execute on function public.definir_status_usuario(uuid, text) to authenticated;

-- Bloqueio de dados para quem não foi aprovado.
alter table public.lancamentos enable row level security;
alter table public.analises_mercado enable row level security;
alter table public.uso_assistente enable row level security;

drop policy if exists "exige aprovacao" on public.lancamentos;
create policy "exige aprovacao" on public.lancamentos
  as restrictive for all to authenticated
  using (public.usuario_aprovado())
  with check (public.usuario_aprovado());

drop policy if exists "exige aprovacao" on public.analises_mercado;
create policy "exige aprovacao" on public.analises_mercado
  as restrictive for all to authenticated
  using (public.usuario_aprovado())
  with check (public.usuario_aprovado());

drop policy if exists "exige aprovacao" on public.uso_assistente;
create policy "exige aprovacao" on public.uso_assistente
  as restrictive for all to authenticated
  using (public.usuario_aprovado())
  with check (public.usuario_aprovado());

-- Super usuário.
update public.usuarios set admin = true, status = 'aprovado'
where email = 'duducp2013@gmail.com';
