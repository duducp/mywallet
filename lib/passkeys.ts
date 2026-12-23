import { supabase } from '@/lib/supabase';

export type Passkey = {
  id: string;
  name: string;
  createdOn: string;
  lastUsedAt: string | null;
};

type ErrorData = { message: string; code: string; name: string };

function errorData(error: unknown): ErrorData {
  const e = error as { message?: string; code?: string; name?: string };
  return { message: e?.message ?? '', code: e?.code ?? '', name: e?.name ?? '' };
}

export function supportsPasskey(): boolean {
  return typeof window !== 'undefined' && !!window.PublicKeyCredential;
}

function translatePasskeyError(error: unknown): string {
  const { message, code, name } = errorData(error);

  if (code === 'passkey_disabled') return 'Passkey não está habilitado neste projeto.';
  if (code === 'webauthn_credential_exists') return 'Este autenticador já está cadastrado na sua conta.';
  if (code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') {
    return 'Este autenticador já está cadastrado na sua conta.';
  }
  if (code === 'too_many_passkeys') return 'Limite de passkeys atingido. Remova uma antes de adicionar outra.';
  if (code === 'webauthn_challenge_expired' || code === 'webauthn_challenge_not_found') {
    return 'A verificação expirou. Tente de novo.';
  }
  if (code === 'webauthn_credential_not_found' || code === 'webauthn_verification_failed') {
    return 'A passkey escolhida não está mais cadastrada nesta conta. Remova as passkeys antigas do gerenciador de senhas e tente de novo.';
  }
  if (code === 'ERROR_CEREMONY_ABORTED') {
    return 'Não foi possível usar o passkey. Tente de novo ou entre com e-mail e senha.';
  }
  if (name === 'SecurityError') return 'Abra o app no mesmo domínio em que a passkey foi cadastrada.';
  if (name === 'NotAllowedError' || /not allowed|cancel|abort/i.test(message)) {
    return 'Não foi possível usar o passkey. Tente de novo ou entre com e-mail e senha.';
  }
  console.error('[passkeys]', error);
  return 'Não foi possível usar o passkey. Tente de novo.';
}

function passkeyError(error: unknown): Error {
  const { code, name } = errorData(error);
  const cancelled = name === 'NotAllowedError' || code === 'ERROR_CEREMONY_ABORTED';
  return Object.assign(new Error(translatePasskeyError(error)), {
    code,
    cause: error,
    cancelado: cancelled,
  });
}

export function cancelledError(error: unknown): boolean {
  return !!(error as { cancelado?: boolean } | null)?.cancelado;
}

export async function listPasskeys(): Promise<Passkey[]> {
  const { data, error } = await supabase.auth.passkey.list();
  if (error) throw passkeyError(error);
  if (!data) throw new Error('Não foi possível carregar as passkeys.');
  return data.map((p) => ({
    id: p.id,
    name: p.friendly_name || 'Passkey',
    createdOn: p.created_at,
    lastUsedAt: p.last_used_at ?? null,
  }));
}

export async function registerPasskey() {
  const { data, error } = await supabase.auth.registerPasskey();
  if (error) throw passkeyError(error);
  return data;
}

export async function renamePasskey(passkeyId: string, friendlyName: string) {
  const name = friendlyName.trim();
  if (!name) throw new Error('Digite um nome para a passkey.');
  if (name.length > 120) throw new Error('O nome pode ter no máximo 120 caracteres.');
  const { error } = await supabase.auth.passkey.update({ passkeyId, friendlyName: name });
  if (error) throw passkeyError(error);
}

export async function removePasskey(passkeyId: string) {
  const { error } = await supabase.auth.passkey.delete({ passkeyId });
  if (error) throw passkeyError(error);
}

export async function signInWithPasskey() {
  const { data, error } = await supabase.auth.signInWithPasskey();
  if (error) throw passkeyError(error);
  return data;
}
