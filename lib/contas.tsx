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
import { limparSessaoLocal } from '@/lib/sessao-local';
import { useToast } from '@/components/ui/toast';

const CHAVE_CONTAS = 'mywallet:contas:v1';
export const LIMITE_CONTAS = 5;

export type ContaSalva = {
  uid: string;
  email: string;
  access_token: string;
  refresh_token: string;
  atualizado_em: number;
  usada_em: number;
};

type Registro = { ativa: string | null; contas: ContaSalva[] };

export function destinoAposSair(contas: ContaSalva[], uidSaindo: string | null) {
  return contas.some((c) => c.uid !== uidSaindo) ? '/contas' : '/';
}

/**
 * Encerra a sessão (deste aparelho ou de todos) e devolve o destino após sair.
 * Centraliza o logout para que toda tela limpe o cache local antes de navegar.
 */
export async function sairDaConta(
  contas: ContaSalva[],
  ativa: string | null,
  opcoes: { todos?: boolean } = {},
): Promise<string> {
  const destino = destinoAposSair(contas, ativa);
  try {
    await supabase.auth.signOut(opcoes.todos ? { scope: 'global' } : undefined);
  } finally {
    limparSessaoLocal();
  }
  return destino;
}

const VAZIO: Registro = { ativa: null, contas: [] };

const CODIGOS_TOKEN_INVALIDO = [
  'refresh_token_not_found',
  'refresh_token_already_used',
  'session_expired',
  'invalid_grant',
];

/** Status HTTP de um erro do GoTrue, mesmo quando ele não é uma `AuthApiError`. */
function statusDoErro(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const status = (error as { status?: unknown }).status;
  return typeof status === 'number' ? status : null;
}

// Só trata como "sessão expirada" o que o GoTrue rejeita de forma definitiva.
// 429/403/408 e respostas inesperadas (proxy/WAF) são passageiras.
function tokenInvalido(error: unknown) {
  // 401 do GoTrue é sessão inválida mesmo quando o erro não chega como
  // `AuthApiError` (ex.: token de refresh recusado no `setSession`).
  if (statusDoErro(error) === 401) return true;

  // Alguns erros do SDK chegam como AuthError simples, mas ainda trazem o código.
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && CODIGOS_TOKEN_INVALIDO.includes(code)) return true;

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
  return CODIGOS_TOKEN_INVALIDO.includes(error.code);
}

function normalizarConta(valor: unknown): ContaSalva | null {
  if (!valor || typeof valor !== 'object') return null;
  const c = valor as Partial<ContaSalva>;
  if (typeof c.uid !== 'string' || !c.uid) return null;
  if (typeof c.email !== 'string' || !c.email) return null;
  if (typeof c.access_token !== 'string' || !c.access_token) return null;
  if (typeof c.refresh_token !== 'string' || !c.refresh_token) return null;
  const agora = Date.now();
  return {
    uid: c.uid,
    email: c.email,
    access_token: c.access_token,
    refresh_token: c.refresh_token,
    atualizado_em: Number.isFinite(c.atualizado_em) ? Number(c.atualizado_em) : agora,
    usada_em: Number.isFinite(c.usada_em) ? Number(c.usada_em) : agora,
  };
}

function lerContas(): Registro {
  if (typeof window === 'undefined') return VAZIO;
  try {
    const bruto = localStorage.getItem(CHAVE_CONTAS);
    if (!bruto) return VAZIO;
    const lido = JSON.parse(bruto) as { ativa?: unknown; contas?: unknown };
    const lista = Array.isArray(lido.contas)
      ? lido.contas.map(normalizarConta).filter((c): c is ContaSalva => c !== null)
      : [];
    const porUid = new Map<string, ContaSalva>();
    for (const conta of lista) {
      const anterior = porUid.get(conta.uid);
      if (!anterior || conta.atualizado_em >= anterior.atualizado_em) porUid.set(conta.uid, conta);
    }
    const contas = [...porUid.values()]
      .sort((a, b) => b.usada_em - a.usada_em)
      .slice(0, LIMITE_CONTAS);
    const ativa = typeof lido.ativa === 'string' && contas.some((c) => c.uid === lido.ativa)
      ? lido.ativa
      : null;
    return { ativa, contas };
  } catch {
    return VAZIO;
  }
}

function gravarContas(registro: Registro): boolean {
  if (typeof window === 'undefined') return false;
  try {
    localStorage.setItem(CHAVE_CONTAS, JSON.stringify(registro));
    return true;
  } catch {
    return false;
  }
}

type ContextoContas = {
  contas: ContaSalva[];
  ativa: string | null;
  pronto: boolean;
  trocar: (uid: string) => Promise<boolean>;
  remover: (uid: string) => void;
};

const Contexto = createContext<ContextoContas>({
  contas: [],
  ativa: null,
  pronto: false,
  trocar: async () => false,
  remover: () => {},
});

export const useContas = () => useContext(Contexto);

export function ContasProvider({ children }: { children: ReactNode }) {
  const { mostrar } = useToast();
  const [registro, setRegistro] = useState<Registro>(VAZIO);
  const [pronto, setPronto] = useState(false);
  const registroRef = useRef<Registro>(VAZIO);
  const trocandoRef = useRef(false);
  const trocandoParaRef = useRef<string | null>(null);
  const sessaoUidRef = useRef<string | null>(null);

  const atualizar = useCallback((proximo: Registro) => {
    registroRef.current = proximo;
    setRegistro(proximo);
    gravarContas(proximo);
  }, []);

  // Carrega o registro antes de qualquer sincronização de sessão.
  useEffect(() => {
    const lido = lerContas();
    registroRef.current = lido;
    setRegistro(lido);
    setPronto(true);
  }, []);

  const sincronizar = useCallback((sessao: Session, usar = false) => {
    sessaoUidRef.current = sessao.user.id;
    const atual = registroRef.current;
    const existente = atual.contas.find((c) => c.uid === sessao.user.id);

    // Trocou de conta por qualquer caminho (troca, adicionar ou outra aba).
    if (atual.ativa && atual.ativa !== sessao.user.id) limparSessaoLocal();

    const agora = Date.now();
    const nova: ContaSalva = {
      uid: sessao.user.id,
      email: sessao.user.email ?? existente?.email ?? 'Conta',
      access_token: sessao.access_token,
      refresh_token: sessao.refresh_token,
      atualizado_em: agora,
      usada_em: usar || !existente ? agora : existente.usada_em,
    };

    let contas = existente
      ? atual.contas.map((c) => (c.uid === nova.uid ? nova : c))
      : [...atual.contas, nova];

    // Corrida entre abas: se passou do limite, abre espaço na conta mais antiga.
    if (!existente && contas.length > LIMITE_CONTAS) {
      const removivel = [...atual.contas].sort((a, b) => a.usada_em - b.usada_em)[0];
      if (removivel) {
        contas = contas.filter((c) => c.uid !== removivel.uid);
        mostrar(`Limite de ${LIMITE_CONTAS} contas: ${removivel.email} saiu da lista.`, 'info');
      }
    }

    atualizar({ ativa: nova.uid, contas });
  }, [atualizar, mostrar]);

  // Sincroniza a sessão ativa e os tokens a cada login/renovação.
  useEffect(() => {
    let vivo = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!vivo) return;
      if (data.session) {
        sincronizar(data.session);
        return;
      }
      // Sem sessão: a lista continua salva, mas ninguém está ativo.
      const atual = registroRef.current;
      sessaoUidRef.current = null;
      if (atual.ativa) atualizar({ ...atual, ativa: null });
    });

    const { data: sub } = supabase.auth.onAuthStateChange((evento, sessao) => {
      if (!sessao) {
        const atual = registroRef.current;
        const uidSessao = sessaoUidRef.current;
        sessaoUidRef.current = null;
        const emTroca = trocandoParaRef.current !== null;
        // Saída remove a conta da sessão; carregar sem sessão mantém a lista.
        const contas = evento === 'SIGNED_OUT' && !emTroca && uidSessao
          ? atual.contas.filter((c) => c.uid !== uidSessao)
          : atual.contas;
        if (!atual.ativa && contas === atual.contas) return;
        atualizar({ ativa: null, contas });
        return;
      }
      sincronizar(sessao, evento === 'SIGNED_IN');
    });

    return () => {
      vivo = false;
      sub.subscription.unsubscribe();
    };
  }, [atualizar, sincronizar]);

  // Outra aba alterou a lista: reflete sem sobrescrever.
  useEffect(() => {
    const aoMudar = (e: StorageEvent) => {
      if (e.key !== CHAVE_CONTAS && e.key !== null) return;
      const lido = lerContas();
      registroRef.current = lido;
      setRegistro(lido);
    };
    window.addEventListener('storage', aoMudar);
    return () => window.removeEventListener('storage', aoMudar);
  }, []);

  const trocar = useCallback(async (uid: string) => {
    const alvo = registroRef.current.contas.find((c) => c.uid === uid);
    if (!alvo) return false;
    if (registroRef.current.ativa === uid) return true;
    if (trocandoRef.current) return false;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      mostrar('Sem conexão. Tente de novo quando a internet voltar.', 'erro');
      return false;
    }

    trocandoRef.current = true;
    trocandoParaRef.current = uid;
    try {
      limparSessaoLocal();
      const { data, error } = await supabase.auth.setSession({
        access_token: alvo.access_token,
        refresh_token: alvo.refresh_token,
      });

      if (!error && data.session) {
        sincronizar(data.session, true);
        mostrar(`Agora você está em ${alvo.email}.`, 'sucesso');
        return true;
      }

      // Falha de rede/servidor: a sessão anterior normalmente continua válida.
      // Não esqueça a conta por causa de uma queda passageira de conexão.
      if (error && isAuthRetryableFetchError(error)) {
        const { data: atual } = await supabase.auth.getSession();
        if (atual.session) sincronizar(atual.session);
        mostrar('Não foi possível trocar agora. Verifique a conexão e tente de novo.', 'erro');
        return false;
      }

      // Depois de uma falha, se não sobrou sessão válida a conta não pode ser
      // usada — independentemente do formato do erro. A pessoa precisa entrar
      // de novo; mostrar "tente em instantes" só adia o problema.
      const { data: atual } = await supabase.auth.getSession();

      // Erro que não prova que o token morreu e a sessão atual continua válida:
      // preserva a conta para tentar de novo.
      if (!tokenInvalido(error) && atual.session) {
        sincronizar(atual.session);
        mostrar('Não foi possível trocar agora. Tente de novo em instantes.', 'erro');
        return false;
      }

      // Sessão alvo inválida: só ela sai da lista; as demais continuam salvas.
      if (atual.session) {
        sincronizar(atual.session);
        const depois = registroRef.current;
        atualizar({ ...depois, contas: depois.contas.filter((c) => c.uid !== uid) });
      } else {
        const depois = registroRef.current;
        atualizar({ ativa: null, contas: depois.contas.filter((c) => c.uid !== uid) });
      }
      mostrar(`A sessão de ${alvo.email} expirou. Entre novamente com a senha.`, 'erro', {
        duracao: 12_000,
        acao: {
          rotulo: 'Entrar',
          onClick: () => window.location.assign('/contas'),
        },
      });
      return false;
    } catch {
      mostrar('Não foi possível trocar de conta. Tente de novo.', 'erro');
      return false;
    } finally {
      trocandoRef.current = false;
      trocandoParaRef.current = null;
    }
  }, [atualizar, mostrar, sincronizar]);

  const remover = useCallback((uid: string) => {
    const atual = registroRef.current;
    const alvo = atual.contas.find((c) => c.uid === uid);
    // Guarda só a conta da sessão viva; listas deslogadas podem remover qualquer uma.
    if (!alvo || sessaoUidRef.current === uid) return;
    atualizar({ ...atual, contas: atual.contas.filter((c) => c.uid !== uid) });
    mostrar(`${alvo.email} foi removida deste navegador.`, 'info');
  }, [atualizar, mostrar]);

  const contas = useMemo(() => {
    return [...registro.contas].sort((a, b) => {
      if (a.uid === registro.ativa) return -1;
      if (b.uid === registro.ativa) return 1;
      return b.usada_em - a.usada_em;
    });
  }, [registro]);

  const valor = useMemo(
    () => ({ contas, ativa: registro.ativa, pronto, trocar, remover }),
    [contas, registro.ativa, pronto, trocar, remover],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
