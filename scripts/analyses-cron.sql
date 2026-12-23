-- Atualização horária das análises de mercado (Edge Function `analises`).
-- O segredo e a URL ficam em uma tabela privada, sem grants para o cliente.

create table if not exists public.app_config (
  chave text primary key,
  valor text not null
);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;

-- Preencha uma única vez (as URLs no app_config; os segredos no Vault):
--   insert into public.app_config (chave, valor) values
--     ('analises_url', 'https://<projeto>.supabase.co/functions/v1/analises')
--   on conflict (chave) do update set valor = excluded.valor;
--   select vault.create_secret('<CRON_SECRET>', 'analises_secret', 'Segredo do cron de analises');
--   select vault.create_secret('<DEEPSEEK_API_KEY>', 'deepseek_api_key', 'Chave DeepSeek');

create or replace function public.solicitar_analises()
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
  select valor into v_url from public.app_config where chave = 'analises_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'analises_secret' limit 1;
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
    timeout_milliseconds := 120000
  ) into v_req;

  return v_req;
end;
$function$;

-- Ninguém além do dono (postgres, que roda o pg_cron) executa a função.
revoke execute on function public.solicitar_analises() from public, anon, authenticated;
grant execute on function public.solicitar_analises() to postgres;

select cron.unschedule('analises-horaria')
where exists (select 1 from cron.job where jobname = 'analises-horaria');

-- De hora em hora, logo depois da rodada de preços (:00/:01).
select cron.schedule(
  'analises-horaria',
  '5 * * * *',
  $cron$select public.solicitar_analises();$cron$
);
