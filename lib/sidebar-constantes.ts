// Constantes e validação da sidebar, compartilhadas entre o provider e o
// script inline do layout. Este módulo não é 'use client': o layout (server
// component) importa os valores para montar o bootstrap antes do paint.

export const CHAVE_SIDEBAR = 'mywallet:sidebar';
export const LARGURA_PADRAO = 272;
export const LARGURA_MIN = 216;
export const LARGURA_MAX = 360;
export const LARGURA_TRILHO = 80;

export function larguraValida(largura: unknown): number {
  if (typeof largura !== 'number' || !Number.isFinite(largura)) return LARGURA_PADRAO;
  return Math.min(LARGURA_MAX, Math.max(LARGURA_MIN, Math.round(largura)));
}

// O teto de 40% da viewport só encolhe a exibição; a largura preferida salva
// não muda. Abaixo de ~900px o teto é menor que 360, mas a sidebar só existe
// a partir de lg (1024px), onde o teto nunca corta a preferência.
export function limitarLargura(largura: number, viewport: number): number {
  const tetoViewport = viewport > 0 ? Math.round(viewport * 0.4) : LARGURA_MAX;
  const teto = Math.max(LARGURA_MIN, Math.min(LARGURA_MAX, tetoViewport));
  const numero = Number.isFinite(largura) ? Math.round(largura) : LARGURA_PADRAO;
  return Math.min(teto, Math.max(LARGURA_MIN, numero));
}
