import { supabase } from '@/lib/supabase';

export type Passkey = {
  id: string;
  nome: string;
  criadaEm: string;
  ultimoUsoEm: string | null;
};

type DadosErro = { mensagem: string; codigo: string; nome: string };

function dadosErro(error: unknown): DadosErro {
  const e = error as { message?: string; code?: string; name?: string };
  return { mensagem: e?.message ?? '', codigo: e?.code ?? '', nome: e?.name ?? '' };
}

export function suportaPasskey(): boolean {
  return typeof window !== 'undefined' && !!window.PublicKeyCredential;
}

export function traduzirErroPasskey(error: unknown): string {
  const { mensagem, codigo, nome } = dadosErro(error);

  if (codigo === 'passkey_disabled') return 'Passkey não está habilitado neste projeto.';
  if (codigo === 'webauthn_credential_exists') return 'Este autenticador já está cadastrado na sua conta.';
  if (codigo === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') {
    return 'Este autenticador já está cadastrado na sua conta.';
  }
  if (codigo === 'too_many_passkeys') return 'Limite de passkeys atingido. Remova uma antes de adicionar outra.';
  if (codigo === 'webauthn_challenge_expired' || codigo === 'webauthn_challenge_not_found') {
    return 'A verificação expirou. Tente de novo.';
  }
  if (codigo === 'webauthn_credential_not_found') {
    return 'Este passkey não está mais cadastrado na conta. Tente outro ou entre com e-mail e senha.';
  }
  if (codigo === 'webauthn_verification_failed') {
    return 'Não foi possível validar o passkey. Tente de novo.';
  }
  if (codigo === 'ERROR_CEREMONY_ABORTED') {
    return 'Não foi possível usar o passkey. Tente de novo ou entre com e-mail e senha.';
  }
  if (nome === 'SecurityError') return 'Passkey só funciona no endereço oficial do MyWallet.';
  if (nome === 'NotAllowedError' || /not allowed|cancel|abort/i.test(mensagem)) {
    return 'Não foi possível usar o passkey. Tente de novo ou entre com e-mail e senha.';
  }
  console.error('[passkeys]', error);
  return 'Não foi possível usar o passkey. Tente de novo.';
}

function erroPasskey(error: unknown): Error {
  const { codigo, nome } = dadosErro(error);
  const cancelado = nome === 'NotAllowedError' || codigo === 'ERROR_CEREMONY_ABORTED';
  return Object.assign(new Error(traduzirErroPasskey(error)), {
    code: codigo,
    cause: error,
    cancelado,
  });
}

export function erroCancelado(error: unknown): boolean {
  return !!(error as { cancelado?: boolean } | null)?.cancelado;
}

export async function listarPasskeys(): Promise<Passkey[]> {
  const { data, error } = await supabase.auth.passkey.list();
  if (error) throw erroPasskey(error);
  if (!data) throw new Error('Não foi possível carregar as passkeys.');
  return data.map((p) => ({
    id: p.id,
    nome: p.friendly_name || 'Passkey',
    criadaEm: p.created_at,
    ultimoUsoEm: p.last_used_at ?? null,
  }));
}

export async function registrarPasskey() {
  const { data, error } = await supabase.auth.registerPasskey();
  if (error) throw erroPasskey(error);
  return data;
}

export async function renomearPasskey(passkeyId: string, friendlyName: string) {
  const nome = friendlyName.trim();
  if (!nome) throw new Error('Digite um nome para a passkey.');
  if (nome.length > 120) throw new Error('O nome pode ter no máximo 120 caracteres.');
  const { error } = await supabase.auth.passkey.update({ passkeyId, friendlyName: nome });
  if (error) throw erroPasskey(error);
}

export async function removerPasskey(passkeyId: string) {
  const { error } = await supabase.auth.passkey.delete({ passkeyId });
  if (error) throw erroPasskey(error);
}

export async function entrarComPasskey() {
  const { data, error } = await supabase.auth.signInWithPasskey();
  if (error) throw erroPasskey(error);
  return data;
}
