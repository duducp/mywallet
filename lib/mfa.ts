import { supabase } from '@/lib/supabase';

export type FatorTotp = {
  id: string;
  nome: string;
  criadoEm: string;
  atualizadoEm: string | null;
};

type DadosErro = { mensagem: string; codigo: string; nome: string };

function dadosErro(error: unknown): DadosErro {
  const e = error as { message?: string; code?: string; name?: string };
  return { mensagem: e?.message ?? '', codigo: e?.code ?? '', nome: e?.name ?? '' };
}

export function traduzirErroMfa(error: unknown): string {
  const { mensagem, codigo } = dadosErro(error);
  if (codigo.includes('mfa_verification_failed') || /invalid.*code/i.test(mensagem)) {
    return 'Código incorreto. Confira no app e tente de novo.';
  }
  if (codigo.includes('challenge_expired') || /expired/i.test(mensagem)) {
    return 'O código expirou. Gere um novo no app.';
  }
  if (/rate limit|too many/i.test(mensagem)) {
    return 'Muitas tentativas. Aguarde um pouco e tente de novo.';
  }
  return mensagem || 'Não foi possível concluir a verificação.';
}

// Lê o nível da sessão atual: 'aal1' significa que falta o segundo fator
// quando `proximo` é 'aal2'.
export async function nivelAal(): Promise<{ atual: string | null; proximo: string | null }> {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) return { atual: null, proximo: null };
  return { atual: data.currentLevel ?? null, proximo: data.nextLevel ?? null };
}

export async function precisaSegundoFator(): Promise<boolean> {
  const { atual, proximo } = await nivelAal();
  return atual === 'aal1' && proximo === 'aal2';
}

export async function listarFatores(): Promise<FatorTotp[]> {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw new Error(traduzirErroMfa(error));
  return (data?.totp ?? [])
    .filter((f) => f.status === 'verified')
    .map((f) => ({
      id: f.id,
      nome: f.friendly_name || 'Autenticador',
      criadoEm: f.created_at,
      atualizadoEm: f.updated_at ?? null,
    }));
}

export async function iniciarTotp(nome = 'MyWallet') {
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: nome,
  });
  if (error) throw new Error(traduzirErroMfa(error));
  return {
    id: data.id,
    qr: data.totp.qr_code,
    segredo: data.totp.secret,
    uri: data.totp.uri,
  };
}

export async function confirmarTotp(factorId: string, codigo: string) {
  const limpo = codigo.replace(/\D/g, '');
  if (limpo.length !== 6) throw new Error('Digite os 6 dígitos do app autenticador.');

  const { data: desafio, error: eDesafio } = await supabase.auth.mfa.challenge({ factorId });
  if (eDesafio) throw new Error(traduzirErroMfa(eDesafio));

  const { error } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: desafio.id,
    code: limpo,
  });
  if (error) throw new Error(traduzirErroMfa(error));
}

export async function removerFator(factorId: string) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) throw new Error(traduzirErroMfa(error));
}

export async function removerTodosFatores() {
  const fatores = await listarFatores();
  for (const fator of fatores) await removerFator(fator.id);
}
