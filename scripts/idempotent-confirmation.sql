-- Idempotência da confirmação de lançamentos vindos do assistente.
alter table public.lancamentos add column if not exists confirmacao_id text;

create unique index if not exists lancamentos_confirmacao_unica
  on public.lancamentos (user_id, confirmacao_id)
  where confirmacao_id is not null;
