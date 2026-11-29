-- Transferências entre contas em public.financial_entries.
-- Rode depois de scripts/finance.sql (a tabela precisa existir).
-- Idempotente: pode ser reaplicado.

-- Tipo `transfer` na mesma tabela: uma linha por transferência, com
-- `account` = origem e `account_to` = destino. Não entra em entradas/saídas.
alter table public.financial_entries drop constraint if exists financial_entries_type_check;
alter table public.financial_entries
  add constraint financial_entries_type_check
  check (type in ('income', 'expense', 'transfer'));

alter table public.financial_entries add column if not exists account_to text;

-- Transferência exige as duas contas e não faz sentido transferir para si.
alter table public.financial_entries drop constraint if exists financial_entries_transfer_accounts;
alter table public.financial_entries
  add constraint financial_entries_transfer_accounts
  check (
    type <> 'transfer'
    or (account is not null and account_to is not null and account <> account_to)
  );
