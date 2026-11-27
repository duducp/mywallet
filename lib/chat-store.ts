'use client';

import { useEffect, useSyncExternalStore } from 'react';
import type { Bloco } from '@/lib/chat-blocos';

export type Mensagem = {
  role: 'user' | 'assistant';
  content: string;
  erro?: boolean;
  interrompido?: boolean;
  hora?: number;
  ui?: Bloco[];
  /** Só em memória; não é persistida no localStorage. */
  imagem?: string;
};

let uidAtual: string | null = null;
let mensagens: Mensagem[] = [];
let carregado = false;
let timerPersistir: number | undefined;
const ouvintes = new Set<() => void>();
const VAZIO: Mensagem[] = [];

const chave = (uid: string) => `mywallet:chat:${uid}`;

function notificar() {
  for (const ouvinte of ouvintes) ouvinte();
}

function persistir() {
  if (!uidAtual || typeof window === 'undefined') return;
  const alvo = uidAtual;
  window.clearTimeout(timerPersistir);
  timerPersistir = window.setTimeout(() => {
    if (!alvo || uidAtual !== alvo) return;
    try {
      const limpas = mensagens.slice(-60).map(({ role, content, erro, interrompido, hora, ui }) => ({
        role, content, erro, interrompido, hora, ui,
      }));
      localStorage.setItem(chave(alvo), JSON.stringify(limpas));
    } catch {
      // Sem espaço ou storage bloqueado: a conversa segue em memória.
    }
  }, 250);
}

export function definirMensagens(proximas: Mensagem[] | ((atual: Mensagem[]) => Mensagem[])) {
  mensagens = typeof proximas === 'function' ? proximas(mensagens) : proximas;
  persistir();
  notificar();
}

export function limparMensagens() {
  mensagens = [];
  persistir();
  notificar();
}

export function carregarMensagens(uid: string) {
  if (uidAtual === uid && carregado) return;
  uidAtual = uid;
  carregado = true;
  try {
    const bruto = localStorage.getItem(chave(uid));
    const lido = bruto ? JSON.parse(bruto) : [];
    mensagens = Array.isArray(lido)
      ? lido.filter((m: Mensagem) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string')
      : [];
  } catch {
    mensagens = [];
  }
  notificar();
}

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => { ouvintes.delete(ouvinte); };
}

export function useMensagens(uid: string | null) {
  const lista = useSyncExternalStore(assinar, () => mensagens, () => VAZIO);

  useEffect(() => {
    if (uid) carregarMensagens(uid);
  }, [uid]);

  useEffect(() => {
    if (typeof window === 'undefined' || !uid) return;
    const aoMudar = (e: StorageEvent) => {
      if (e.key === chave(uid)) {
        carregado = false;
        carregarMensagens(uid);
      }
    };
    window.addEventListener('storage', aoMudar);
    return () => window.removeEventListener('storage', aoMudar);
  }, [uid]);

  // Evita mostrar a conversa do usuário anterior por um frame ao trocar de conta.
  if (!uid || uid !== uidAtual) return VAZIO;

  return lista;
}
