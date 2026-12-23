const STORAGE_KEY = 'mywallet:assistente-inicio';

/** Preferência deste aparelho: abrir o assistente assim que o app é acessado. */
export function readAssistantAutostart(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveAssistantAutostart(active: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, active ? '1' : '0');
  } catch {
    // sem storage: a preferência fica só na memória desta montagem
  }
}
