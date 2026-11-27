-- Taxa em reais cobrada pela corretora em cada compra/venda.
alter table public.lancamentos
  add column if not exists taxa numeric not null default 0
  check (taxa >= 0);
