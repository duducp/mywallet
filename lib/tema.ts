export type Tema = 'light' | 'dark' | 'system';

export const CHAVE_TEMA = 'mywallet:tema';

export function lerTema(): Tema {
  if (typeof window === 'undefined') return 'system';
  try {
    const salvo = localStorage.getItem(CHAVE_TEMA);
    return salvo === 'light' || salvo === 'dark' || salvo === 'system' ? salvo : 'system';
  } catch {
    return 'system';
  }
}

export function resolverTema(tema: Tema): 'light' | 'dark' {
  if (tema === 'system' && typeof window !== 'undefined') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return tema === 'dark' ? 'dark' : 'light';
}

export function aplicarTema(tema: Tema): void {
  if (typeof document === 'undefined') return;
  const resolvido = resolverTema(tema);
  const escuro = resolvido === 'dark';
  document.documentElement.classList.toggle('dark', escuro);
  document.documentElement.style.colorScheme = escuro ? 'dark' : 'light';
}

export function salvarTema(tema: Tema): void {
  try {
    localStorage.setItem(CHAVE_TEMA, tema);
  } catch {
    // Storage bloqueado: ainda aplica nesta sessão.
  }
  aplicarTema(tema);
}
