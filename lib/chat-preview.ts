'use client';

// Miniaturas das imagens enviadas nesta sessão, indexadas pela imagem completa.
// O histórico persistido usa a miniatura; a imagem completa fica só em memória
// para a requisição à IA.
const MAX_PREVIAS = 24;
const previas = new Map<string, string>();

export function lembrarPrevia(completa: string, previa: string) {
  if (!completa || !previa) return;
  // Reinserir move a entrada para o fim da fila (descarte da mais antiga).
  previas.delete(completa);
  previas.set(completa, previa);
  while (previas.size > MAX_PREVIAS) {
    const maisAntiga = previas.keys().next().value;
    if (maisAntiga === undefined) break;
    previas.delete(maisAntiga);
  }
}

export function previaDe(imagem: string): string | undefined {
  return previas.get(imagem);
}

export function limparPrevias() {
  previas.clear();
}
