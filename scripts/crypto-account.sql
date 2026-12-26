-- Cripto paga ou recebida por uma conta em reais e transferência entre
-- plataformas, em public.lancamentos.
-- Rode antes do deploy. Idempotente: pode ser reaplicado.

-- Conta em reais que pagou a compra ou recebeu a venda. O débito e o crédito
-- são derivados desta coluna (lib/finance-data.ts), sem linha própria em
-- financial_entries. Vazia, o lançamento não mexe no dinheiro.
alter table public.lancamentos add column if not exists conta text;

-- Liga as duas pontas de uma transferência: uma `venda` na origem e uma
-- `compra` no destino, com o mesmo id.
alter table public.lancamentos add column if not exists transferencia_id uuid;

create index if not exists lancamentos_transferencia_idx
  on public.lancamentos (transferencia_id)
  where transferencia_id is not null;

create index if not exists lancamentos_conta_idx
  on public.lancamentos (user_id)
  where conta is not null;

-- A API do Supabase guarda o schema em cache; sem isto a coluna nova pode
-- demorar a aparecer.
notify pgrst, 'reload schema';
