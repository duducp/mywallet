'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { isAuthApiError, isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { clearLocalSession } from '@/lib/local-session';
import { useToast } from '@/components/ui/toast';

const ACCOUNTS_KEY = 'mywallet:contas:v1';
export const ACCOUNT_LIMIT = 5;

export type SavedAccount = {
  uid: string;
  email: string;
  access_token: string;
  refresh_token: string;
  atualizado_em: number;
  usada_em: number;
};

type AccountStore = { ativa: string | null; contas: SavedAccount[] };

export function destinationAfterSignOut(accounts: SavedAccount[], leavingUid: string | null) {
  return accounts.some((c) => c.uid !== leavingUid) ? '/accounts' : '/';
}

/**
 * Encerra a sessão (deste aparelho ou de todos) e devolve o destino após sair.
 * Centraliza o logout para que toda tela limpe o cache local antes de navegar.
 */
export async function signOutAccount(
  accounts: SavedAccount[],
  active: string | null,
  options: { everything?: boolean } = {},
): Promise<string> {
  const destination = destinationAfterSignOut(accounts, active);
  try {
    await supabase.auth.signOut(options.everything ? { scope: 'global' } : undefined);
  } finally {
    clearLocalSession();
  }
  return destination;
}

const EMPTY: AccountStore = { ativa: null, contas: [] };

const INVALID_TOKEN_CODES = [
  'refresh_token_not_found',
  'refresh_token_already_used',
  'session_expired',
  'invalid_grant',
];

/** Status HTTP de um erro do GoTrue, mesmo quando ele não é uma `AuthApiError`. */
function statusFromError(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const status = (error as { status?: unknown }).status;
  return typeof status === 'number' ? status : null;
}

// Só trata como "sessão expirada" o que o GoTrue rejeita de forma definitiva.
// 429/403/408 e respostas inesperadas (proxy/WAF) são passageiras.
function invalidToken(error: unknown) {
  // 401 do GoTrue é sessão inválida mesmo quando o erro não chega como
  // `AuthApiError` (ex.: token de refresh recusado no `setSession`).
  if (statusFromError(error) === 401) return true;

  // Alguns erros do SDK chegam como AuthError simples, mas ainda trazem o código.
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && INVALID_TOKEN_CODES.includes(code)) return true;

  if (!isAuthApiError(error)) {
    const message = (error as { message?: unknown } | null)?.message;
    return (
      typeof message === 'string' &&
      /refresh token (not found|already used)|invalid[_ ]grant|session (expired|not found)|jwt (expired|invalid)/i.test(
        message,
      )
    );
  }
  if (error.status !== 400 && error.status !== 401) return false;
  if (!error.code) return true;
  return INVALID_TOKEN_CODES.includes(error.code);
}

function normalizeAccount(value: unknown): SavedAccount | null {
  if (!value || typeof value !== 'object') return null;
  const c = value as Partial<SavedAccount>;
  if (typeof c.uid !== 'string' || !c.uid) return null;
  if (typeof c.email !== 'string' || !c.email) return null;
  if (typeof c.access_token !== 'string' || !c.access_token) return null;
  if (typeof c.refresh_token !== 'string' || !c.refresh_token) return null;
  const now = Date.now();
  return {
    uid: c.uid,
    email: c.email,
    access_token: c.access_token,
    refresh_token: c.refresh_token,
    atualizado_em: Number.isFinite(c.atualizado_em) ? Number(c.atualizado_em) : now,
    usada_em: Number.isFinite(c.usada_em) ? Number(c.usada_em) : now,
  };
}

function readAccounts(): AccountStore {
  if (typeof window === 'undefined') return EMPTY;
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as { ativa?: unknown; contas?: unknown };
    const list = Array.isArray(parsed.contas)
      ? parsed.contas.map(normalizeAccount).filter((c): c is SavedAccount => c !== null)
      : [];
    const byUid = new Map<string, SavedAccount>();
    for (const account of list) {
      const previous = byUid.get(account.uid);
      if (!previous || account.atualizado_em >= previous.atualizado_em) byUid.set(account.uid, account);
    }
    const accounts = [...byUid.values()]
      .sort((a, b) => b.usada_em - a.usada_em)
      .slice(0, ACCOUNT_LIMIT);
    const active = typeof parsed.ativa === 'string' && accounts.some((c) => c.uid === parsed.ativa)
      ? parsed.ativa
      : null;
    return { ativa: active, contas: accounts };
  } catch {
    return EMPTY;
  }
}

function writeAccounts(record: AccountStore): boolean {
  if (typeof window === 'undefined') return false;
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

type AccountsContextValue = {
  accounts: SavedAccount[];
  active: string | null;
  ready: boolean;
  switchTo: (uid: string) => Promise<boolean>;
  removeItem: (uid: string) => void;
};

const ContextValue = createContext<AccountsContextValue>({
  accounts: [],
  active: null,
  ready: false,
  switchTo: async () => false,
  removeItem: () => {},
});

export const useAccounts = () => useContext(ContextValue);

export function AccountsProvider({ children }: { children: ReactNode }) {
  const { show } = useToast();
  const [record, setRegistro] = useState<AccountStore>(EMPTY);
  const [ready, setPronto] = useState(false);
  const recordRef = useRef<AccountStore>(EMPTY);
  const switchingRef = useRef(false);
  const switchingToRef = useRef<string | null>(null);
  const sessionUidRef = useRef<string | null>(null);

  const refresh = useCallback((nextValue: AccountStore) => {
    recordRef.current = nextValue;
    setRegistro(nextValue);
    writeAccounts(nextValue);
  }, []);

  // Carrega o registro antes de qualquer sincronização de sessão.
  useEffect(() => {
    const parsed = readAccounts();
    recordRef.current = parsed;
    setRegistro(parsed);
    setPronto(true);
  }, []);

  const sync = useCallback((session: Session, use = false) => {
    sessionUidRef.current = session.user.id;
    const current = recordRef.current;
    const existing = current.contas.find((c) => c.uid === session.user.id);

    // Trocou de conta por qualquer caminho (troca, adicionar ou outra aba).
    if (current.ativa && current.ativa !== session.user.id) clearLocalSession();

    const now = Date.now();
    const newItem: SavedAccount = {
      uid: session.user.id,
      email: session.user.email ?? existing?.email ?? 'Conta',
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      atualizado_em: now,
      usada_em: use || !existing ? now : existing.usada_em,
    };

    let accounts = existing
      ? current.contas.map((c) => (c.uid === newItem.uid ? newItem : c))
      : [...current.contas, newItem];

    // Corrida entre abas: se passou do limite, abre espaço na conta mais antiga.
    if (!existing && accounts.length > ACCOUNT_LIMIT) {
      const removable = [...current.contas].sort((a, b) => a.usada_em - b.usada_em)[0];
      if (removable) {
        accounts = accounts.filter((c) => c.uid !== removable.uid);
        show(`Limite de ${ACCOUNT_LIMIT} contas: ${removable.email} saiu da lista.`, 'info');
      }
    }

    refresh({ ativa: newItem.uid, contas: accounts });
  }, [refresh, show]);

  // Sincroniza a sessão ativa e os tokens a cada login/renovação.
  useEffect(() => {
    let alive = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      if (data.session) {
        sync(data.session);
        return;
      }
      // Sem sessão: a lista continua salva, mas ninguém está ativo.
      const current = recordRef.current;
      sessionUidRef.current = null;
      if (current.ativa) refresh({ ...current, ativa: null });
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        const current = recordRef.current;
        const sessionUid = sessionUidRef.current;
        sessionUidRef.current = null;
        const switching = switchingToRef.current !== null;
        // Saída remove a conta da sessão; carregar sem sessão mantém a lista.
        const accounts = event === 'SIGNED_OUT' && !switching && sessionUid
          ? current.contas.filter((c) => c.uid !== sessionUid)
          : current.contas;
        if (!current.ativa && accounts === current.contas) return;
        refresh({ ativa: null, contas: accounts });
        return;
      }
      sync(session, event === 'SIGNED_IN');
    });

    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [refresh, sync]);

  // Outra aba alterou a lista: reflete sem sobrescrever.
  useEffect(() => {
    const onChanged = (e: StorageEvent) => {
      if (e.key !== ACCOUNTS_KEY && e.key !== null) return;
      const parsed = readAccounts();
      recordRef.current = parsed;
      setRegistro(parsed);
    };
    window.addEventListener('storage', onChanged);
    return () => window.removeEventListener('storage', onChanged);
  }, []);

  const switchTo = useCallback(async (uid: string) => {
    const target = recordRef.current.contas.find((c) => c.uid === uid);
    if (!target) return false;
    if (recordRef.current.ativa === uid) return true;
    if (switchingRef.current) return false;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      show('Sem conexão. Tente de novo quando a internet voltar.', 'erro');
      return false;
    }

    switchingRef.current = true;
    switchingToRef.current = uid;
    try {
      clearLocalSession();
      const { data, error } = await supabase.auth.setSession({
        access_token: target.access_token,
        refresh_token: target.refresh_token,
      });

      if (!error && data.session) {
        sync(data.session, true);
        show(`Agora você está em ${target.email}.`, 'sucesso');
        return true;
      }

      // Falha de rede/servidor: a sessão anterior normalmente continua válida.
      // Não esqueça a conta por causa de uma queda passageira de conexão.
      if (error && isAuthRetryableFetchError(error)) {
        const { data: current } = await supabase.auth.getSession();
        if (current.session) sync(current.session);
        show('Não foi possível trocar agora. Verifique a conexão e tente de novo.', 'erro');
        return false;
      }

      // Depois de uma falha, se não sobrou sessão válida a conta não pode ser
      // usada — independentemente do formato do erro. A pessoa precisa entrar
      // de novo; mostrar "tente em instantes" só adia o problema.
      const { data: current } = await supabase.auth.getSession();

      // Erro que não prova que o token morreu e a sessão atual continua válida:
      // preserva a conta para tentar de novo.
      if (!invalidToken(error) && current.session) {
        sync(current.session);
        show('Não foi possível trocar agora. Tente de novo em instantes.', 'erro');
        return false;
      }

      // Sessão alvo inválida: só ela sai da lista; as demais continuam salvas.
      if (current.session) {
        sync(current.session);
        const after = recordRef.current;
        refresh({ ...after, contas: after.contas.filter((c) => c.uid !== uid) });
      } else {
        const after = recordRef.current;
        refresh({ ativa: null, contas: after.contas.filter((c) => c.uid !== uid) });
      }
      show(`A sessão de ${target.email} expirou. Entre novamente com a senha.`, 'erro', {
        duration: 12_000,
        action: {
          label: 'Entrar',
          onClick: () => window.location.assign('/accounts'),
        },
      });
      return false;
    } catch {
      show('Não foi possível trocar de conta. Tente de novo.', 'erro');
      return false;
    } finally {
      switchingRef.current = false;
      switchingToRef.current = null;
    }
  }, [refresh, show, sync]);

  const removeItem = useCallback((uid: string) => {
    const current = recordRef.current;
    const target = current.contas.find((c) => c.uid === uid);
    // Guarda só a conta da sessão viva; listas deslogadas podem remover qualquer uma.
    if (!target || sessionUidRef.current === uid) return;
    refresh({ ...current, contas: current.contas.filter((c) => c.uid !== uid) });
    show(`${target.email} foi removida deste navegador.`, 'info');
  }, [refresh, show]);

  const accounts = useMemo(() => {
    return [...record.contas].sort((a, b) => {
      if (a.uid === record.ativa) return -1;
      if (b.uid === record.ativa) return 1;
      return b.usada_em - a.usada_em;
    });
  }, [record]);

  const value = useMemo(
    () => ({ accounts, active: record.ativa, ready, switchTo, removeItem }),
    [accounts, record.ativa, ready, switchTo, removeItem],
  );

  return <ContextValue.Provider value={value}>{children}</ContextValue.Provider>;
}
