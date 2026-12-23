export type PriceAlertMode = 'modal' | 'toast' | 'off';

const MODE_KEY = 'mywallet:alertas-precos';
const MUTE_KEY = 'mywallet:silenciar-precos';

export const MUTE_DURATIONS = [
  { rotulo: '30 min', ms: 30 * 60_000 },
  { rotulo: '1 h', ms: 60 * 60_000 },
  { rotulo: '4 h', ms: 4 * 60 * 60_000 },
  { rotulo: '24 h', ms: 24 * 60 * 60_000 },
] as const;

export function readAlertMode(): PriceAlertMode {
  if (typeof window === 'undefined') return 'toast';
  const savedValue = localStorage.getItem(MODE_KEY);
  return savedValue === 'modal' || savedValue === 'off' ? savedValue : 'toast';
}

export function saveAlertMode(mode: PriceAlertMode) {
  localStorage.setItem(MODE_KEY, mode);
}

export function mutePrices(ms: number) {
  sessionStorage.setItem(MUTE_KEY, String(Date.now() + ms));
}

export function unmutePrices() {
  sessionStorage.removeItem(MUTE_KEY);
}

export function mutedUntil(): number {
  const value = Number(sessionStorage.getItem(MUTE_KEY) ?? 0);
  return Number.isFinite(value) ? value : 0;
}

export function pricesMuted(): boolean {
  return mutedUntil() > Date.now();
}
