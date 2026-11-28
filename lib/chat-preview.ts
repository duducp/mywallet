'use client';

// Miniaturas das imagens enviadas nesta sessão, indexadas pela imagem completa.
// O histórico persistido usa a miniatura; a imagem completa fica só em memória
// para a requisição à IA.
const previas = new Map<string, string>();

export function lembrarPrevia(completa: string, previa: string) {
  if (completa && previa) previas.set(completa, previa);
}

export function previaDe(imagem: string): string | undefined {
  return previas.get(imagem);
}
