-- Segredos do app no Vault (criptografados) e RPC de leitura restrita.
-- O runtime de secrets das Edge Functions está pausado; o Vault resolve o
-- armazenamento em repouso sem expor os valores para o cliente.

create extension if not exists supabase_vault;

create or replace function public.get_app_secret(p_nome text)
returns text
language sql
security definer
set search_path = ''
as $function$
  select decrypted_secret from vault.decrypted_secrets where name = p_nome limit 1
$function$;

revoke all on function public.get_app_secret(text) from public, anon, authenticated;
grant execute on function public.get_app_secret(text) to service_role;

-- Criação/migração (rodar uma vez; não imprime o valor):
--   select vault.create_secret('<CRON_SECRET>', 'analises_secret', 'Segredo do cron de analises');
--   select vault.create_secret('<CRON_SECRET>', 'precos_secret', 'Segredo do cron de precos');
--   select vault.create_secret('<DEEPSEEK_API_KEY>', 'deepseek_api_key', 'Chave DeepSeek');
--
-- Migração a partir do app_config antigo:
--   do $$
--   declare v text;
--   begin
--     select valor into v from public.app_config where chave = 'deepseek_api_key';
--     if v is not null and not exists (select 1 from vault.secrets where name = 'deepseek_api_key') then
--       perform vault.create_secret(v, 'deepseek_api_key', 'Chave DeepSeek');
--     end if;
--   end $$;
--   delete from public.app_config where chave in ('deepseek_api_key','analises_secret','precos_secret');
