import { supabase } from '@/lib/supabase';

export type UserStatus = 'pendente' | 'aprovado' | 'rejeitado';

export type User = {
  id: string;
  email: string;
  nome: string;
  sobrenome: string;
  status: UserStatus;
  admin: boolean;
  criado_em: string;
  aprovado_em: string | null;
};

type UserProfile = Pick<User, 'id' | 'email' | 'nome' | 'sobrenome' | 'status' | 'admin'>;

const COLUMNS = 'id, email, nome, sobrenome, status, admin, criado_em, aprovado_em';

export function fullName(u: Pick<User, 'nome' | 'sobrenome' | 'email'>) {
  return `${u.nome} ${u.sobrenome}`.trim() || u.email;
}

export function initials(u: Pick<User, 'nome' | 'sobrenome' | 'email'>) {
  const name = `${u.nome} ${u.sobrenome}`.trim();
  if (!name) return (u.email[0] ?? '?').toUpperCase();
  const pieces = name.split(/\s+/);
  return ((pieces[0]?.[0] ?? '') + (pieces.at(-1)?.[0] ?? '')).toUpperCase();
}

export async function readMyProfile(uid: string, email: string): Promise<UserProfile> {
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

  return (data as UserProfile | null) ?? {
    id: uid,
    email,
    nome: '',
    sobrenome: '',
    status: 'pendente',
    admin: false,
  };
}

export async function listUsers(): Promise<User[]> {
  const { data, error } = await supabase
    .from('usuarios')
    .select(COLUMNS)
    .order('criado_em', { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as User[];
}

export async function setUserStatus(uid: string, status: UserStatus) {
  const { error } = await supabase.rpc('definir_status_usuario', {
    p_uid: uid,
    p_status: status,
  });
  if (error) throw new Error(error.message);
}
