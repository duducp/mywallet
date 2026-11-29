export type ModoAlertaPrecos = 'modal' | 'toast' | 'off';

const MODO_KEY = 'mywallet:alertas-precos';
const SILENCIO_KEY = 'mywallet:silenciar-precos';

export const DURACOES_SILENCIO = [
  { rotulo: '30 min', ms: 30 * 60_000 },
  { rotulo: '1 h', ms: 60 * 60_000 },
  { rotulo: '4 h', ms: 4 * 60 * 60_000 },
  { rotulo: '24 h', ms: 24 * 60 * 60_000 },
] as const;

export function lerModoAlerta(): ModoAlertaPrecos {
  if (typeof window === 'undefined') return 'toast';
  const salvo = localStorage.getItem(MODO_KEY);
  return salvo === 'modal' || salvo === 'off' ? salvo : 'toast';
}

export function salvarModoAlerta(modo: ModoAlertaPrecos) {
  localStorage.setItem(MODO_KEY, modo);
}

export function silenciarPrecos(ms: number) {
  sessionStorage.setItem(SILENCIO_KEY, String(Date.now() + ms));
}

export function reativarPrecos() {
  sessionStorage.removeItem(SILENCIO_KEY);
}

export function silenciadoAte(): number {
  const valor = Number(sessionStorage.getItem(SILENCIO_KEY) ?? 0);
  return Number.isFinite(valor) ? valor : 0;
}

export function precosSilenciados(): boolean {
  return silenciadoAte() > Date.now();
}
