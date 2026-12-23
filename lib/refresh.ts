type Task = () => Promise<void> | void;

const tasks = new Set<Task>();

// Registra a rotina de recarga da tela atual. Retorna a função de limpeza.
export function registerRefresh(fn: Task) {
  tasks.add(fn);
  return () => {
    tasks.delete(fn);
  };
}

export async function refreshData(): Promise<void> {
  if (!tasks.size) return;
  await Promise.allSettled([...tasks].map(async (fn) => fn()));
}
