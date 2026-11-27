type Tarefa = () => Promise<void> | void;

let tarefa: Tarefa | null = null;

// Registra a rotina de recarga da tela atual. Retorna a função de limpeza.
export function registrarAtualizacao(fn: Tarefa) {
  tarefa = fn;
  return () => {
    if (tarefa === fn) tarefa = null;
  };
}

export async function atualizarDados(): Promise<void> {
  if (!tarefa) return;
  try {
    await tarefa();
  } catch {
    // A tela já mostra o erro; o gesto apenas termina.
  }
}
