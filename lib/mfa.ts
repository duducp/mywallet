import { supabase } from '@/lib/supabase';

export type TotpFactor = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string | null;
};

export type RecoveryStatus =
  | { situation: 'ok'; total: number; remainingItems: number }
  | { situation: 'sem_codigos' }
  | { situation: 'indisponivel' }
  | { situation: 'erro' };

type ErrorData = { message: string; code: string };

const UNAVAILABLE_CODES = [
  'mfa_recovery_codes_enroll_not_enabled',
  'mfa_recovery_codes_verify_not_enabled',
];

function errorData(error: unknown): ErrorData {
  const e = error as { message?: string; code?: string };
  return { message: e?.message ?? '', code: e?.code ?? '' };
}

function translateMfaError(error: unknown): string {
  const { message, code } = errorData(error);
  if (code.includes('mfa_recovery_codes_locked')) {
    return 'Muitos códigos errados. Aguarde alguns minutos e tente de novo.';
  }
  if (UNAVAILABLE_CODES.some((c) => code.includes(c))) {
    return 'Códigos de recuperação não estão disponíveis neste projeto. Remova o fator pelo dashboard do Supabase.';
  }
  if (code.includes('mfa_recovery_codes_sole_factor')) {
    return 'Remova os códigos de recuperação junto com o autenticador.';
  }
  if (code.includes('mfa_verification_failed') || /invalid.*code/i.test(message)) {
    return 'Código incorreto. Confira e tente de novo.';
  }
  if (code.includes('challenge_expired') || /expired/i.test(message)) {
    return 'O código expirou. Gere um novo no app.';
  }
  if (code.includes('insufficient_aal')) {
    return 'Sua sessão precisa ser verificada de novo. Entre novamente para continuar.';
  }
  if (code.includes('mfa_factor_name_conflict')) {
    return 'Já existe um autenticador com esse nome. Feche e abra a ativação de novo.';
  }
  if (code.includes('too_many_enrolled_mfa_factors')) {
    return 'Você já tem o número máximo de autenticadores cadastrados.';
  }
  if (code.includes('mfa_verified_factor_exists')) {
    return 'Você já tem um conjunto de códigos de recuperação. Gere novos para substituí-lo.';
  }
  if (code.includes('mfa_factor_not_found')) {
    return 'Autenticador não encontrado. Atualize a página e tente de novo.';
  }
  if (
    code.includes('over_request_rate_limit') ||
    code.includes('over_email_send_rate_limit') ||
    /rate limit|too many/i.test(message)
  ) {
    return 'Muitas tentativas. Aguarde um pouco e tente de novo.';
  }
  console.error('[mfa]', error);
  return 'Não foi possível concluir a verificação.';
}

// Mantém o código original no erro para que os helpers acima e os chamadores
// possam distinguir "já existem códigos" de uma falha genérica.
function mfaError(error: unknown): Error {
  const { code } = errorData(error);
  return Object.assign(new Error(translateMfaError(error)), { code, cause: error });
}

export function recoveryUnavailable(error: unknown): boolean {
  const { code } = errorData(error);
  return UNAVAILABLE_CODES.some((c) => code.includes(c));
}

export function codesAlreadyExist(error: unknown): boolean {
  return errorData(error).code.includes('mfa_verified_factor_exists');
}

type AalLevel = 'aal1' | 'aal2' | (string & {});

// Lê o nível da sessão atual: 'aal1' significa que falta o segundo fator
// quando `proximo` é 'aal2'. `null` quer dizer desconhecido (a leitura falhou
// ou não há sessão): quem chama não pode tratar `null` como "não há segundo
// fator".
async function aalLevel(): Promise<{ current: AalLevel | null; nextValue: AalLevel | null }> {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) return { current: null, nextValue: null };
  return { current: data.currentLevel ?? null, nextValue: data.nextLevel ?? null };
}

// `null` = não foi possível determinar; nunca assumir que não precisa.
export async function needsSecondFactor(): Promise<boolean | null> {
  const { current, nextValue } = await aalLevel();
  if (current === null || nextValue === null) return null;
  return current === 'aal1' && nextValue === 'aal2';
}

export async function listFactors(): Promise<TotpFactor[]> {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw mfaError(error);
  return (data?.totp ?? [])
    .filter((f) => f.status === 'verified')
    .map((f) => ({
      id: f.id,
      name: f.friendly_name || 'Autenticador',
      createdAt: f.created_at,
      updatedAt: f.updated_at ?? null,
    }));
}

// Um fator pendente (não verificado) continua ocupando o `friendlyName` no
// GoTrue, então uma ativação abandonada impede novas tentativas. Remover um
// fator não verificado não exige AAL2; se a listagem falhar, seguimos com o
// enroll (o conflito de nome ainda aparece como erro traduzido).
async function clearPendingFactors() {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) console.warn('[mfa] limpar pendentes:', error.code ?? error.message);
  const pendingItems = (data?.all ?? []).filter(
    (f) => f.factor_type === 'totp' && f.status === 'unverified'
  );
  for (const factor of pendingItems) {
    const { error: e } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (e) console.warn('[mfa] remover pendente:', e.code ?? e.message);
  }
}

type TotpEnrollment = {
  id: string;
  qr: string;
  secret: string;
  uri: string;
};

export async function startTotp(name = 'MyWallet'): Promise<TotpEnrollment> {
  await clearPendingFactors();
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: name,
    issuer: 'MyWallet',
  });
  if (error) throw mfaError(error);
  return {
    id: data.id,
    qr: data.totp.qr_code,
    secret: data.totp.secret,
    uri: data.totp.uri,
  };
}

export async function confirmTotp(factorId: string, code: string) {
  const clean = code.replace(/\D/g, '');
  if (clean.length !== 6) throw new Error('Digite os 6 dígitos do app autenticador.');

  const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
  if (challengeError) throw mfaError(challengeError);

  const { error } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challenge.id,
    code: clean,
  });
  if (error) throw mfaError(error);
}

/** Exige sessão AAL2 (o gate garante isso dentro do app). */
export async function removeFactor(factorId: string) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) throw mfaError(error);
}

export async function recoveryStatus(): Promise<RecoveryStatus> {
  try {
    const { data, error } = await supabase.auth.mfa.recoveryCodes.getStatus();
    if (error) {
      if (errorData(error).code.includes('mfa_factor_not_found')) return { situation: 'sem_codigos' };
      return { situation: recoveryUnavailable(error) ? 'indisponivel' : 'erro' };
    }
    return { situation: 'ok', total: data.total, remainingItems: data.remaining };
  } catch {
    return { situation: 'erro' };
  }
}

/** Exige AAL2 e um fator verificado. Pode falhar com mfa_verified_factor_exists. */
export async function generateRecoveryCodes(): Promise<string[]> {
  try {
    const { data, error } = await supabase.auth.mfa.recoveryCodes.generate({
      friendlyName: 'Códigos de recuperação',
    });
    if (error) throw error;
    return data.codes;
  } catch (error) {
    throw mfaError(error);
  }
}

// Invalida o conjunto anterior. Só chamar depois de confirmação explícita.
export async function regenerateRecoveryCodes(): Promise<string[]> {
  try {
    const { data, error } = await supabase.auth.mfa.recoveryCodes.regenerate();
    if (error) throw error;
    return data.codes;
  } catch (error) {
    throw mfaError(error);
  }
}

/** Exige AAL2. Remove o conjunto de códigos de recuperação do usuário. */
export async function removeRecoveryCodes() {
  try {
    const { error } = await supabase.auth.mfa.recoveryCodes.unenroll();
    if (error) throw error;
  } catch (error) {
    throw mfaError(error);
  }
}

/** Funciona em AAL1, consome o código e sobe a sessão para AAL2. */
export async function verifyRecoveryCode(code: string) {
  const clean = code.replace(/[\s-]/g, '');
  if (!clean) throw new Error('Digite um código de recuperação.');
  try {
    const { error } = await supabase.auth.mfa.recoveryCodes.verify({ code: clean });
    if (error) throw error;
    return;
  } catch (error) {
    throw mfaError(error);
  }
}

/** Código TOTP: só dígitos, no máximo 6 (o app autenticador mostra 6). */
export const sanitizeTotpCode = (value: string) => value.replace(/\D/g, '').slice(0, 6);
