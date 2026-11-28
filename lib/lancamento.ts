// Rótulo e estilo do tipo de lançamento. Compartilhado pelas listas, detalhes e
// relacionados para não divergir entre telas.
export function rotuloTipo(t: string) {
  return t === 'compra' ? 'Compra' : t === 'venda' ? 'Venda' : 'Ganho';
}

export function badgeTipo(t: string) {
  return t === 'compra'
    ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
    : t === 'ganho'
      ? 'bg-state-success-base text-state-success-text'
      : 'bg-background-tertiary-error text-text-error-primary';
}
