-- Atualização compartilhada de preços via Edge Function `precos`.
-- Uma execução a cada 5 minutos para todos os usuários.
--
-- O fluxo SQL antigo (solicitar_precos_mercado/processar_precos_mercado) foi
-- removido do banco e não volta mais.

drop function if exists public.atualizar_precos_agora();
drop function if exists public.processar_precos_mercado(bigint);
drop function if exists public.solicitar_precos_mercado();

create table if not exists public.precos_mercado (
  simbolo text primary key,
  coingecko_id text,
  preco_brl numeric not null check (preco_brl > 0),
  atualizado_em timestamptz not null default now()
);
alter table public.precos_mercado enable row level security;
drop policy if exists "precos_mercado_leitura" on public.precos_mercado;
create policy "precos_mercado_leitura" on public.precos_mercado
  for select to authenticated using (true);
grant select on public.precos_mercado to authenticated;

-- O cliente só lê; a Edge Function `precos` grava com service role.
revoke all on public.precos_mercado from anon;
revoke insert, update, delete, truncate, references, trigger on public.precos_mercado from authenticated;

-- Configuração privada da função e do cron.
create table if not exists public.app_config (
  chave text primary key,
  valor text not null
);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;

-- Preencha uma única vez (a URL no app_config; os segredos no Vault):
--   insert into public.app_config (chave, valor) values
--     ('precos_url', 'https://<projeto>.supabase.co/functions/v1/precos')
--   on conflict (chave) do update set valor = excluded.valor;
--   select vault.create_secret('<PRECOS_SECRET>', 'precos_secret', 'Segredo do cron de precos');
--   select vault.create_secret('<COINGECKO_API_KEY opcional>', 'coingecko_api_key', 'Chave CoinGecko');

create or replace function public.solicitar_precos_edge()
returns bigint
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_url text;
  v_secret text;
  v_req bigint;
begin
  select valor into v_url from public.app_config where chave = 'precos_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'precos_secret' limit 1;
  if v_url is null or v_secret is null then
    return null;
  end if;

  select net.http_post(
    url := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', v_secret
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  ) into v_req;

  return v_req;
end;
$function$;

-- Ninguém além do dono (postgres, que roda o pg_cron) executa a função.
revoke execute on function public.solicitar_precos_edge() from public, anon, authenticated;
grant execute on function public.solicitar_precos_edge() to postgres;

-- Desliga o fluxo antigo, se ainda existir.
select cron.unschedule('precos-solicitar')
where exists (select 1 from cron.job where jobname = 'precos-solicitar');
select cron.unschedule('precos-processar')
where exists (select 1 from cron.job where jobname = 'precos-processar');

select cron.unschedule('precos-edge')
where exists (select 1 from cron.job where jobname = 'precos-edge');
select cron.schedule(
  'precos-edge',
  '*/5 * * * *',
  $cron$select public.solicitar_precos_edge();$cron$
);
