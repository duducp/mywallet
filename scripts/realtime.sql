-- Habilita o Supabase Realtime nas tabelas usadas pela carteira.
-- Execute uma vez por projeto (é idempotente o suficiente para inspeção manual).

alter publication supabase_realtime add table public.lancamentos;
alter publication supabase_realtime add table public.cotacoes_atuais;
alter publication supabase_realtime add table public.precos_mercado;

-- Necessário para receber eventos de DELETE com RLS/replica identity.
alter table public.lancamentos replica identity full;
alter table public.cotacoes_atuais replica identity full;
