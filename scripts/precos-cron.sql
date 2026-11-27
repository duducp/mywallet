-- Atualização compartilhada de preços via pg_cron + pg_net.
-- Uma única execução a cada 5 minutos para todos os usuários.

create extension if not exists pg_cron;
create extension if not exists pg_net;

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

-- Dispara uma requisição à CoinGecko com todos os ids conhecidos em carteira.
create or replace function public.solicitar_precos_mercado()
returns bigint
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_ids text;
  v_req bigint;
begin
  select string_agg(distinct id, ',') into v_ids
  from (
    select coalesce(l.coingecko_id, c.coingecko_id) as id
    from public.lancamentos l
    left join public.cotacoes_atuais c on c.simbolo = l.simbolo
    where coalesce(l.coingecko_id, c.coingecko_id) is not null
    union
    select coingecko_id from public.cotacoes_atuais where coingecko_id is not null
  ) x;

  if v_ids is null then
    return null;
  end if;

  select net.http_get(
    url := 'https://api.coingecko.com/api/v3/simple/price?ids=' || v_ids || '&vs_currencies=brl',
    timeout_milliseconds := 15000
  ) into v_req;

  return v_req;
end;
$function$;

-- Lê a resposta de uma requisição específica (ou a última) e faz upsert no cache global.
drop function if exists public.processar_precos_mercado();
create or replace function public.processar_precos_mercado(p_req bigint default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_json jsonb;
  v_count integer := 0;
begin
  select content::jsonb into v_json
  from net._http_response
  where status_code = 200
    and content is not null
    and (p_req is null or id = p_req)
  order by id desc
  limit 1;

  if v_json is null then
    return 0;
  end if;

  insert into public.precos_mercado (simbolo, coingecko_id, preco_brl, atualizado_em)
  select l.simbolo, e.key, (e.value ->> 'brl')::numeric, now()
  from jsonb_each(v_json) e
  join (
    select distinct simbolo, coingecko_id
    from public.lancamentos
    where coingecko_id is not null
    union
    select distinct simbolo, coingecko_id
    from public.cotacoes_atuais
    where coingecko_id is not null
  ) l on l.coingecko_id = e.key
  where (e.value ->> 'brl') is not null
    and (e.value ->> 'brl')::numeric > 0
  on conflict (simbolo) do update set
    coingecko_id = excluded.coingecko_id,
    preco_brl = excluded.preco_brl,
    atualizado_em = excluded.atualizado_em;

  get diagnostics v_count = row_count;
  return v_count;
end;
$function$;

grant execute on function public.processar_precos_mercado(bigint) to authenticated;

-- Job 1: a cada 5 minutos, dispara a requisição.
select cron.unschedule('precos-solicitar')
where exists (select 1 from cron.job where jobname = 'precos-solicitar');
select cron.schedule(
  'precos-solicitar',
  '*/5 * * * *',
  $cron$select public.solicitar_precos_mercado();$cron$
);

-- Job 2: a cada 5 minutos (1 min depois), processa a resposta e grava.
select cron.unschedule('precos-processar')
where exists (select 1 from cron.job where jobname = 'precos-processar');
select cron.schedule(
  'precos-processar',
  '1-59/5 * * * *',
  $cron$select public.processar_precos_mercado();$cron$
);
