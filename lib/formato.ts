// Formatação de exibição em pt-BR e datas no calendário local. Valores do
// usuário passam por useValores()/Money (privacidade); aqui fica só o texto.

const doisDigitos = (n: number) => String(n).padStart(2, '0');

/**
 * Data local (AAAA-MM-DD). As movimentações são gravadas no calendário local,
 * então comparamos por dia local — diferente dos preços, que seguem o dia UTC
 * da CoinGecko.
 */
export function diaLocal(t: number | Date = Date.now()): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
}

export const hoje = () => diaLocal();

/** AAAA-MM-DD → DD/MM/AAAA. */
export const fmtData = (d: string | null) => (d ? d.split('-').reverse().join('/') : '-');

export const fmtQtd = (n: number) =>
  Number(n.toFixed(8)).toLocaleString('pt-BR', { maximumFractionDigits: 8 });

export const brl = (n: number | null) =>
  n == null || isNaN(n) ? '-' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

type Instante = string | number | Date;

/** HH:MM */
export const fmtHora = (t: Instante) =>
  new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** DD/MM */
export const fmtDiaMes = (t: Instante) =>
  new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/** DD/MM, HH:MM */
export const fmtDiaMesHora = (t: Instante) =>
  new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** DD/MM/AAAA, HH:MM */
export const fmtDataHora = (t: Instante) =>
  new Date(t).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

/** DD/MM/AAAA de um instante (timestamp do banco), no fuso local. */
export const fmtDataDoInstante = (t: Instante) => new Date(t).toLocaleDateString('pt-BR');

export const ehHoje = (t: Instante) => new Date(t).toDateString() === new Date().toDateString();

/** 1,2 mi / 35 mil; abaixo de mil devolve null para quem chama decidir. */
export function milharCompacto(n: number, casasMil = 1): string | null {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (abs >= 1_000) return `${(n / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: casasMil })} mil`;
  return null;
}
