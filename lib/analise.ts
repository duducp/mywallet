export type { Tendencia, Sugestao, Risco, SaudeDinheiro, DestaqueDinheiro, DestaqueCripto, DinheiroAnalise, AtivoAnalise, AnaliseMercado } from '@/supabase/functions/_shared/dominio/analise';
import { chamarFuncaoDaSessao } from '@/lib/funcoes';
import type { AnaliseMercado, Risco, SaudeDinheiro, Sugestao, Tendencia } from '@/supabase/functions/_shared/dominio/analise';

export const ROTULO_SAUDE: Record<SaudeDinheiro, string> = {
  boa: 'Saudável',
  atencao: 'Atenção',
  critica: 'Crítica',
};

export const ESTILO_SAUDE: Record<SaudeDinheiro, string> = {
  boa: 'bg-state-success-base text-state-success-text',
  atencao: 'bg-state-warning-base text-state-warning-text',
  critica: 'bg-background-tertiary-error text-text-error-primary',
};

// Rótulos e estilos compartilhados pelas telas que mostram a análise.
export const ROTULO_SUGESTAO: Record<Sugestao, string> = {
  manter: 'Manter',
  comprar_aos_poucos: 'Comprar aos poucos',
  vender_parcial: 'Vender parcial',
  aguardar: 'Aguardar',
};

// Versão curta usada nas listas compactas da Home.
export const ROTULO_SUGESTAO_CURTO: Record<Sugestao, string> = {
  manter: 'Manter',
  comprar_aos_poucos: 'Comprar',
  vender_parcial: 'Vender',
  aguardar: 'Aguardar',
};

export const ESTILO_SUGESTAO: Record<Sugestao, string> = {
  manter: 'bg-background-tertiary-default text-text-secondary',
  comprar_aos_poucos: 'bg-state-success-base text-state-success-text',
  vender_parcial: 'bg-background-tertiary-error text-text-error-primary',
  aguardar: 'bg-state-warning-base text-state-warning-text',
};

export const ESTILO_TENDENCIA: Record<Tendencia, string> = {
  alta: 'text-state-success-text',
  baixa: 'text-text-error-primary',
  lateral: 'text-text-tertiary',
};

export const ESTILO_RISCO: Record<Risco, string> = {
  baixo: 'bg-state-success-base text-state-success-text',
  medio: 'bg-state-warning-base text-state-warning-text',
  alto: 'bg-background-tertiary-error text-text-error-primary',
};

export const TOM_RISCO: Record<Risco, string> = {
  baixo: 'text-state-success-text',
  medio: 'text-state-warning-text',
  alto: 'text-text-error-primary',
};

export const ROTULO_RISCO: Record<Risco, string> = {
  baixo: 'Risco baixo',
  medio: 'Risco médio',
  alto: 'Risco alto',
};

export function rotuloTendencia(t: Tendencia) {
  if (t === 'alta') return 'Tendência de alta';
  if (t === 'baixa') return 'Tendência de baixa';
  return 'Tendência lateral';
}

// Última análise salva do usuário (RLS filtra por user_id). Usada pelas telas
// que só querem exibir a dica já gerada, sem disparar uma nova análise.
export async function buscarAnaliseSalva(): Promise<AnaliseMercado | null> {
  const { supabase } = await import('@/lib/supabase');
  const { data, error } = await supabase
    .from('analises_mercado')
    .select('analise')
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.analise as AnaliseMercado | undefined) ?? null;
}

/** Pede uma análise nova à Edge Function (sujeita a cooldown e limite diário). */
export async function gerarAnalise(): Promise<AnaliseMercado> {
  const r = await chamarFuncaoDaSessao('analises');
  const j = await r.json();
  if (!r.ok) throw new Error(j.erro ?? 'Não consegui gerar a análise.');
  return j as AnaliseMercado;
}
