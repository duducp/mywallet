/**
 * Cache em memória do módulo, por conta: some ao recarregar a página e é
 * limpo ao sair ou trocar de conta (lib/sessao-local.ts).
 * `frescorMs` diz por quanto tempo o valor evita uma nova busca ao montar.
 */
export function criarCacheMemoria<T>(frescorMs = 0) {
  let valor: T | null = null;
  let gravadoEm = 0;
  return {
    ler: (): T | null => valor,
    gravar: (novo: T) => {
      valor = novo;
      gravadoEm = Date.now();
    },
    limpar: () => {
      valor = null;
      gravadoEm = 0;
    },
    fresco: () => valor != null && Date.now() - gravadoEm < frescorMs,
  };
}
