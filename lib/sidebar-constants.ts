// Constantes e validação da sidebar, compartilhadas entre o provider e o
// script inline do layout. Este módulo não é 'use client': o layout (server
// component) importa os valores para montar o bootstrap antes do paint.

export const SIDEBAR_KEY = 'mywallet:sidebar';
export const DEFAULT_WIDTH = 272;
export const MIN_WIDTH = 216;
export const MAX_WIDTH = 360;
export const RAIL_WIDTH = 80;

export function validWidth(width: unknown): number {
  if (typeof width !== 'number' || !Number.isFinite(width)) return DEFAULT_WIDTH;
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)));
}

// O teto de 40% da viewport só encolhe a exibição; a largura preferida salva
// não muda. Abaixo de ~900px o teto é menor que 360, mas a sidebar só existe
// a partir de lg (1024px), onde o teto nunca corta a preferência.
export function clampWidth(width: number, viewport: number): number {
  const viewportCeiling = viewport > 0 ? Math.round(viewport * 0.4) : MAX_WIDTH;
  const ceiling = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, viewportCeiling));
  const num = Number.isFinite(width) ? Math.round(width) : DEFAULT_WIDTH;
  return Math.min(ceiling, Math.max(MIN_WIDTH, num));
}
