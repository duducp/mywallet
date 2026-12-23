export type { Trend, Suggestion, Risk, MoneyHealth, MoneyHighlight, CryptoHighlight, MoneyAnalysis, AssetAnalysis, MarketAnalysis } from '@/supabase/functions/_shared/domain/analysis';
import { callFunctionWithSession } from '@/lib/functions';
import type { MarketAnalysis, Risk, MoneyHealth, Suggestion, Trend } from '@/supabase/functions/_shared/domain/analysis';

export const HEALTH_LABEL: Record<MoneyHealth, string> = {
  boa: 'Saudável',
  atencao: 'Atenção',
  critica: 'Crítica',
};

export const HEALTH_STYLE: Record<MoneyHealth, string> = {
  boa: 'bg-state-success-base text-state-success-text',
  atencao: 'bg-state-warning-base text-state-warning-text',
  critica: 'bg-background-tertiary-error text-text-error-primary',
};

// Rótulos e estilos compartilhados pelas telas que mostram a análise.
export const SUGGESTION_LABEL: Record<Suggestion, string> = {
  manter: 'Manter',
  comprar_aos_poucos: 'Comprar aos poucos',
  vender_parcial: 'Vender parcial',
  aguardar: 'Aguardar',
};

// Versão curta usada nas listas compactas da Home.
export const SHORT_SUGGESTION_LABEL: Record<Suggestion, string> = {
  manter: 'Manter',
  comprar_aos_poucos: 'Comprar',
  vender_parcial: 'Vender',
  aguardar: 'Aguardar',
};

export const SUGGESTION_STYLE: Record<Suggestion, string> = {
  manter: 'bg-background-tertiary-default text-text-secondary',
  comprar_aos_poucos: 'bg-state-success-base text-state-success-text',
  vender_parcial: 'bg-background-tertiary-error text-text-error-primary',
  aguardar: 'bg-state-warning-base text-state-warning-text',
};

export const TREND_STYLE: Record<Trend, string> = {
  alta: 'text-state-success-text',
  baixa: 'text-text-error-primary',
  lateral: 'text-text-tertiary',
};

export const RISK_STYLE: Record<Risk, string> = {
  baixo: 'bg-state-success-base text-state-success-text',
  medio: 'bg-state-warning-base text-state-warning-text',
  alto: 'bg-background-tertiary-error text-text-error-primary',
};

export const RISK_TONE: Record<Risk, string> = {
  baixo: 'text-state-success-text',
  medio: 'text-state-warning-text',
  alto: 'text-text-error-primary',
};

export const RISK_LABEL: Record<Risk, string> = {
  baixo: 'Risco baixo',
  medio: 'Risco médio',
  alto: 'Risco alto',
};

export function trendLabel(t: Trend) {
  if (t === 'alta') return 'Tendência de alta';
  if (t === 'baixa') return 'Tendência de baixa';
  return 'Tendência lateral';
}

// Última análise salva do usuário (RLS filtra por user_id). Usada pelas telas
// que só querem exibir a dica já gerada, sem disparar uma nova análise.
export async function fetchSavedAnalysis(): Promise<MarketAnalysis | null> {
  const { supabase } = await import('@/lib/supabase');
  const { data, error } = await supabase
    .from('analises_mercado')
    .select('analise')
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.analise as MarketAnalysis | undefined) ?? null;
}

/** Pede uma análise nova à Edge Function (sujeita a cooldown e limite diário). */
export async function generateAnalysis(): Promise<MarketAnalysis> {
  const r = await callFunctionWithSession('analises');
  const j = await r.json();
  if (!r.ok) throw new Error(j.erro ?? 'Não consegui gerar a análise.');
  return j as MarketAnalysis;
}
