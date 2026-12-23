'use client';

// Miniaturas das imagens enviadas nesta sessão, indexadas pela imagem completa.
// O histórico persistido usa a miniatura; a imagem completa fica só em memória
// para a requisição à IA.
const MAX_PREVIEWS = 24;
const previews = new Map<string, string>();

export function rememberPreview(complete: string, preview: string) {
  if (!complete || !preview) return;
  // Reinserir move a entrada para o fim da fila (descarte da mais antiga).
  previews.delete(complete);
  previews.set(complete, preview);
  while (previews.size > MAX_PREVIEWS) {
    const oldestEntry = previews.keys().next().value;
    if (oldestEntry === undefined) break;
    previews.delete(oldestEntry);
  }
}

export function previewOf(picture: string): string | undefined {
  return previews.get(picture);
}

export function clearPreviews() {
  previews.clear();
}
