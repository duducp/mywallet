type Tarefa = () => Promise<void> | void;

const tarefas = new Set<Tarefa>();

// Registra a rotina de recarga da tela atual. Retorna a função de limpeza.
export function registrarAtualizacao(fn: Tarefa) {
  tarefas.add(fn);
  return () => {
    tarefas.delete(fn);
  };
}

export async function atualizarDados(): Promise<void> {
  if (!tarefas.size) return;
  await Promise.allSettled([...tarefas].map(async (fn) => fn()));
}
