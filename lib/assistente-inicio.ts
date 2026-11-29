const CHAVE = 'mywallet:assistente-inicio';

/** Preferência deste aparelho: abrir o assistente assim que o app é acessado. */
export function lerAssistenteInicio(): boolean {
  try {
    return localStorage.getItem(CHAVE) === '1';
  } catch {
    return false;
  }
}

export function salvarAssistenteInicio(ativo: boolean): void {
  try {
    localStorage.setItem(CHAVE, ativo ? '1' : '0');
  } catch {
    // sem storage: a preferência fica só na memória desta montagem
  }
}
