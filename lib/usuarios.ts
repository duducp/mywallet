import { supabase } from '@/lib/supabase';

export type StatusUsuario = 'pendente' | 'aprovado' | 'rejeitado';

export type Usuario = {
  id: string;
  email: string;
  nome: string;
  sobrenome: string;
  status: StatusUsuario;
  admin: boolean;
  criado_em: string;
  aprovado_em: string | null;
};

export type PerfilUsuario = Pick<Usuario, 'id' | 'email' | 'nome' | 'sobrenome' | 'status' | 'admin'>;

const COLUNAS = 'id, email, nome, sobrenome, status, admin, criado_em, aprovado_em';

export function nomeCompleto(u: Pick<Usuario, 'nome' | 'sobrenome' | 'email'>) {
  return `${u.nome} ${u.sobrenome}`.trim() || u.email;
}

export function iniciais(u: Pick<Usuario, 'nome' | 'sobrenome' | 'email'>) {
  const nome = `${u.nome} ${u.sobrenome}`.trim();
  if (!nome) return (u.email[0] ?? '?').toUpperCase();
  const partes = nome.split(/\s+/);
  return ((partes[0]?.[0] ?? '') + (partes.at(-1)?.[0] ?? '')).toUpperCase();
}

export async function lerMeuPerfil(uid: string, email: string): Promise<PerfilUsuario> {
  const { data, error } = await supabase
    .from('usuarios')
    .select('id, email, nome, sobrenome, status, admin')
    .eq('id', uid)
    .maybeSingle();

  if (error) {
    // Código publicado antes do script SQL: mantém o app liberado.
    if ((error as { code?: string }).code === '42P01') {
      return { id: uid, email, nome: '', sobrenome: '', status: 'aprovado', admin: false };
    }
    throw new Error(error.message);
  }

  return (data as PerfilUsuario | null) ?? {
    id: uid,
    email,
    nome: '',
    sobrenome: '',
    status: 'pendente',
    admin: false,
  };
}

export async function listarUsuarios(): Promise<Usuario[]> {
  const { data, error } = await supabase
    .from('usuarios')
    .select(COLUNAS)
    .order('criado_em', { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as Usuario[];
}

export async function definirStatusUsuario(uid: string, status: StatusUsuario) {
  const { error } = await supabase.rpc('definir_status_usuario', {
    p_uid: uid,
    p_status: status,
  });
  if (error) throw new Error(error.message);
}
