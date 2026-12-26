// Formatação de exibição em pt-BR e datas no calendário local. Valores do
// usuário passam por useValues()/Money (privacidade); aqui fica só o texto.

const twoDigits = (n: number) => String(n).padStart(2, '0');

/**
 * Data local (AAAA-MM-DD). As movimentações são gravadas no calendário local,
 * então comparamos por dia local — diferente dos preços, que seguem o dia UTC
 * da CoinGecko.
 */
export function localDay(t: number | Date = Date.now()): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${twoDigits(d.getMonth() + 1)}-${twoDigits(d.getDate())}`;
}

export const today = () => localDay();

/** AAAA-MM-DD → DD/MM/AAAA. */
export const fmtDate = (d: string | null) => (d ? d.split('-').reverse().join('/') : '-');

/** “Hoje”, “Ontem” ou “sex., 19 de dez.” (com o ano quando não é o atual). */
export function dayTitle(day: string): string {
  const now = new Date();
  if (day === localDay(now)) return 'Hoje';
  if (day === localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return 'Ontem';
  return new Date(`${day}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'short', day: 'numeric', month: 'short',
    ...(day.startsWith(String(now.getFullYear())) ? {} : { year: 'numeric' }),
  });
}

export const fmtQty = (n: number) =>
  Number(n.toFixed(8)).toLocaleString('pt-BR', { maximumFractionDigits: 8 });

export const brl = (n: number | null) =>
  n == null || isNaN(n) ? '-' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

type Instant = string | number | Date;

/** HH:MM */
export const fmtTime = (t: Instant) =>
  new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** DD/MM */
export const fmtDayMonth = (t: Instant) =>
  new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/** DD/MM, HH:MM */
export const fmtDayMonthTime = (t: Instant) =>
  new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** DD/MM/AAAA, HH:MM */
export const fmtDateTime = (t: Instant) =>
  new Date(t).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

/** DD/MM/AAAA de um instante (timestamp do banco), no fuso local. */
export const fmtInstantDate = (t: Instant) => new Date(t).toLocaleDateString('pt-BR');

export const isToday = (t: Instant) => new Date(t).toDateString() === new Date().toDateString();

/** 1,2 mi / 35 mil; abaixo de mil devolve null para quem chama decidir. */
export function compactThousands(n: number, thousandDecimals = 1): string | null {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (abs >= 1_000) return `${(n / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: thousandDecimals })} mil`;
  return null;
}
