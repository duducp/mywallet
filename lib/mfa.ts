import { supabase } from '@/lib/supabase';

export type FatorTotp = {
  id: string;
  nome: string;
  criadoEm: string;
  atualizadoEm: string | null;
};

export type StatusRecuperacao =
  | { situacao: 'ok'; total: number; restantes: number }
  | { situacao: 'sem_codigos' }
  | { situacao: 'indisponivel' }
  | { situacao: 'erro' };

type DadosErro = { mensagem: string; codigo: string };

const CODIGOS_INDISPONIVEIS = [
  'mfa_recovery_codes_enroll_not_enabled',
  'mfa_recovery_codes_verify_not_enabled',
];

function dadosErro(error: unknown): DadosErro {
  const e = error as { message?: string; code?: string };
  return { mensagem: e?.message ?? '', codigo: e?.code ?? '' };
}

function traduzirErroMfa(error: unknown): string {
  const { mensagem, codigo } = dadosErro(error);
  if (codigo.includes('mfa_recovery_codes_locked')) {
    return 'Muitos códigos errados. Aguarde alguns minutos e tente de novo.';
  }
  if (CODIGOS_INDISPONIVEIS.some((c) => codigo.includes(c))) {
    return 'Códigos de recuperação não estão disponíveis neste projeto. Remova o fator pelo dashboard do Supabase.';
  }
  if (codigo.includes('mfa_recovery_codes_sole_factor')) {
    return 'Remova os códigos de recuperação junto com o autenticador.';
  }
  if (codigo.includes('mfa_verification_failed') || /invalid.*code/i.test(mensagem)) {
    return 'Código incorreto. Confira e tente de novo.';
  }
  if (codigo.includes('challenge_expired') || /expired/i.test(mensagem)) {
    return 'O código expirou. Gere um novo no app.';
  }
  if (codigo.includes('insufficient_aal')) {
    return 'Sua sessão precisa ser verificada de novo. Entre novamente para continuar.';
  }
  if (codigo.includes('mfa_factor_name_conflict')) {
    return 'Já existe um autenticador com esse nome. Feche e abra a ativação de novo.';
  }
  if (codigo.includes('too_many_enrolled_mfa_factors')) {
    return 'Você já tem o número máximo de autenticadores cadastrados.';
  }
  if (codigo.includes('mfa_verified_factor_exists')) {
    return 'Você já tem um conjunto de códigos de recuperação. Gere novos para substituí-lo.';
  }
  if (codigo.includes('mfa_factor_not_found')) {
    return 'Autenticador não encontrado. Atualize a página e tente de novo.';
  }
  if (
    codigo.includes('over_request_rate_limit') ||
    codigo.includes('over_email_send_rate_limit') ||
    /rate limit|too many/i.test(mensagem)
  ) {
    return 'Muitas tentativas. Aguarde um pouco e tente de novo.';
  }
  console.error('[mfa]', error);
  return 'Não foi possível concluir a verificação.';
}

// Mantém o código original no erro para que os helpers acima e os chamadores
// possam distinguir "já existem códigos" de uma falha genérica.
function erroMfa(error: unknown): Error {
  const { codigo } = dadosErro(error);
  return Object.assign(new Error(traduzirErroMfa(error)), { code: codigo, cause: error });
}

export function recuperacaoIndisponivel(error: unknown): boolean {
  const { codigo } = dadosErro(error);
  return CODIGOS_INDISPONIVEIS.some((c) => codigo.includes(c));
}

export function codigosJaExistem(error: unknown): boolean {
  return dadosErro(error).codigo.includes('mfa_verified_factor_exists');
}

type Nivel = 'aal1' | 'aal2' | (string & {});

// Lê o nível da sessão atual: 'aal1' significa que falta o segundo fator
// quando `proximo` é 'aal2'. `null` quer dizer desconhecido (a leitura falhou
// ou não há sessão): quem chama não pode tratar `null` como "não há segundo
// fator".
async function nivelAal(): Promise<{ atual: Nivel | null; proximo: Nivel | null }> {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) return { atual: null, proximo: null };
  return { atual: data.currentLevel ?? null, proximo: data.nextLevel ?? null };
}

// `null` = não foi possível determinar; nunca assumir que não precisa.
export async function precisaSegundoFator(): Promise<boolean | null> {
  const { atual, proximo } = await nivelAal();
  if (atual === null || proximo === null) return null;
  return atual === 'aal1' && proximo === 'aal2';
}

export async function listarFatores(): Promise<FatorTotp[]> {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw erroMfa(error);
  return (data?.totp ?? [])
    .filter((f) => f.status === 'verified')
    .map((f) => ({
      id: f.id,
      nome: f.friendly_name || 'Autenticador',
      criadoEm: f.created_at,
      atualizadoEm: f.updated_at ?? null,
    }));
}

// Um fator pendente (não verificado) continua ocupando o `friendlyName` no
// GoTrue, então uma ativação abandonada impede novas tentativas. Remover um
// fator não verificado não exige AAL2; se a listagem falhar, seguimos com o
// enroll (o conflito de nome ainda aparece como erro traduzido).
async function limparFatoresPendentes() {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) console.warn('[mfa] limpar pendentes:', error.code ?? error.message);
  const pendentes = (data?.all ?? []).filter(
    (f) => f.factor_type === 'totp' && f.status === 'unverified'
  );
  for (const fator of pendentes) {
    const { error: e } = await supabase.auth.mfa.unenroll({ factorId: fator.id });
    if (e) console.warn('[mfa] remover pendente:', e.code ?? e.message);
  }
}

type InscricaoTotp = {
  id: string;
  qr: string;
  segredo: string;
  uri: string;
};

export async function iniciarTotp(nome = 'MyWallet'): Promise<InscricaoTotp> {
  await limparFatoresPendentes();
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: nome,
    issuer: 'MyWallet',
  });
  if (error) throw erroMfa(error);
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
  if (eDesafio) throw erroMfa(eDesafio);

  const { error } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: desafio.id,
    code: limpo,
  });
  if (error) throw erroMfa(error);
}

/** Exige sessão AAL2 (o gate garante isso dentro do app). */
export async function removerFator(factorId: string) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) throw erroMfa(error);
}

export async function statusRecuperacao(): Promise<StatusRecuperacao> {
  try {
    const { data, error } = await supabase.auth.mfa.recoveryCodes.getStatus();
    if (error) {
      if (dadosErro(error).codigo.includes('mfa_factor_not_found')) return { situacao: 'sem_codigos' };
      return { situacao: recuperacaoIndisponivel(error) ? 'indisponivel' : 'erro' };
    }
    return { situacao: 'ok', total: data.total, restantes: data.remaining };
  } catch {
    return { situacao: 'erro' };
  }
}

/** Exige AAL2 e um fator verificado. Pode falhar com mfa_verified_factor_exists. */
export async function gerarCodigosRecuperacao(): Promise<string[]> {
  try {
    const { data, error } = await supabase.auth.mfa.recoveryCodes.generate({
      friendlyName: 'Códigos de recuperação',
    });
    if (error) throw error;
    return data.codes;
  } catch (erro) {
    throw erroMfa(erro);
  }
}

// Invalida o conjunto anterior. Só chamar depois de confirmação explícita.
export async function regenerarCodigosRecuperacao(): Promise<string[]> {
  try {
    const { data, error } = await supabase.auth.mfa.recoveryCodes.regenerate();
    if (error) throw error;
    return data.codes;
  } catch (erro) {
    throw erroMfa(erro);
  }
}

/** Exige AAL2. Remove o conjunto de códigos de recuperação do usuário. */
export async function removerCodigosRecuperacao() {
  try {
    const { error } = await supabase.auth.mfa.recoveryCodes.unenroll();
    if (error) throw error;
  } catch (erro) {
    throw erroMfa(erro);
  }
}

/** Funciona em AAL1, consome o código e sobe a sessão para AAL2. */
export async function verificarCodigoRecuperacao(codigo: string) {
  const limpo = codigo.replace(/[\s-]/g, '');
  if (!limpo) throw new Error('Digite um código de recuperação.');
  try {
    const { error } = await supabase.auth.mfa.recoveryCodes.verify({ code: limpo });
    if (error) throw error;
    return;
  } catch (erro) {
    throw erroMfa(erro);
  }
}

/** Código TOTP: só dígitos, no máximo 6 (o app autenticador mostra 6). */
export const limparCodigoTotp = (valor: string) => valor.replace(/\D/g, '').slice(0, 6);
