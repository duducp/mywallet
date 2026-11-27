-- Exige segundo fator (AAL2) de quem tem TOTP verificado.
-- Rode depois de scripts/analises.sql e scripts/uso-assistente.sql.
--
-- As políticas são RESTRICTIVE: somam em AND com as permissivas existentes,
-- então não é preciso recriar nem conhecer as políticas atuais.
-- Usuários sem fator verificado continuam em AAL1 com acesso normal.

create or replace function public.mfa_ativo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.mfa_factors
    where user_id = (select auth.uid())
      and status = 'verified'
  );
$$;

revoke all on function public.mfa_ativo() from public, anon;
grant execute on function public.mfa_ativo() to authenticated;

create or replace function public.mfa_ok()
returns boolean
language sql
stable
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not public.mfa_ativo();
$$;

revoke all on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;

-- lançamentos
drop policy if exists "exige segundo fator" on public.lancamentos;
create policy "exige segundo fator" on public.lancamentos
  as restrictive for all to authenticated
  using ((select public.mfa_ok()))
  with check ((select public.mfa_ok()));

-- análise salva
drop policy if exists "exige segundo fator" on public.analises_mercado;
create policy "exige segundo fator" on public.analises_mercado
  as restrictive for all to authenticated
  using ((select public.mfa_ok()))
  with check ((select public.mfa_ok()));

-- telemetria de uso do assistente (insert acontece via RPC security invoker)
drop policy if exists "exige segundo fator" on public.uso_assistente;
create policy "exige segundo fator" on public.uso_assistente
  as restrictive for all to authenticated
  using ((select public.mfa_ok()))
  with check ((select public.mfa_ok()));

-- precos_mercado e app_config ficam fora: são leitura pública e o app
-- precisa deles antes de o segundo fator ser verificado.
-- analises_uso fica fora: só a service role acessa.
