/**
 * Cache em memória do módulo, por conta: some ao recarregar a página e é
 * limpo ao sair ou trocar de conta (lib/local-session.ts).
 * `freshMs` diz por quanto tempo o valor evita uma nova busca ao montar.
 */
export function createMemoryCache<T>(freshMs = 0) {
  let value: T | null = null;
  let writtenAt = 0;
  return {
    read: (): T | null => value,
    write: (next: T) => {
      value = next;
      writtenAt = Date.now();
    },
    clear: () => {
      value = null;
      writtenAt = 0;
    },
    fresh: () => value != null && Date.now() - writtenAt < freshMs,
  };
}
