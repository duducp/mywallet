'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useSearchParams } from 'next/navigation';
import { MagicStickLinear } from 'solar-icon-set';
import { atualizarDados } from '@/lib/atualizar';
import { retornoAtual } from '@/lib/retorno';
import { PrivacidadeProvider } from '@/lib/privacidade';
import { useContas } from '@/lib/contas';
import { iniciais as iniciaisUsuario } from '@/lib/usuarios';
import { cx } from '@/utils/cx';
import { PullToRefresh } from '@/components/shell/pull-to-refresh';
import { ComTooltip } from '@/components/ui/icone-botao';
import { useToast } from '@/components/ui/toast';
import { ShellProvider } from '@/components/shell/shell-context';
import { Sidebar } from '@/components/shell/sidebar';
import { AtalhosProvider } from '@/components/shell/atalhos-provider';
import { NavMobile } from '@/components/shell/nav-mobile';
import { DialogoContas } from '@/components/shell/dialogo-contas';
import { useAberturaAutomaticaChat } from '@/components/shell/use-abertura-chat';

const ChatDinamico = dynamic(() => import('@/components/chat/Chat'), {
  ssr: false,
  loading: () => (
    <div data-no-ptr className='fixed inset-0 z-[60] grid place-items-center bg-background-primary-default sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:rounded-3xl sm:border sm:border-border-button-default sm:shadow-xl'>
      <span className='text-caption-1-regular text-text-tertiary'>Carregando assistente…</span>
    </div>
  ),
});

// `next/dynamic` no App Router não expõe `preload`; preaquecemos pelo mesmo
// módulo (mesmos chunks) num import direto que nunca quebra a abertura.
const carregarChat = () => import('@/components/chat/Chat').catch(() => {});
const preaquecerChat = () => {
  void carregarChat();
};

export function AppShell({ email, nome = '', uid, admin, children }: { email: string; nome?: string; uid: string; admin: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const { contas, trocar } = useContas();
  const { mostrar } = useToast();
  const [chatAberto, setChatAberto] = useState(false);
  const emFormulario = /\/(nova|editar|finance\/new|finance\/edit)(\/|$)/.test(pathname);

  useAberturaAutomaticaChat(pathname, emFormulario, () => setChatAberto(true));

  const [contasAberto, setContasAberto] = useState(false);
  const [trocandoConta, setTrocandoConta] = useState<string | null>(null);
  const cliqueConta = useRef<number | null>(null);
  const iniciaisConta = iniciaisUsuario({ nome, sobrenome: '', email });

  const cancelarCliqueConta = () => {
    if (cliqueConta.current !== null) {
      window.clearTimeout(cliqueConta.current);
      cliqueConta.current = null;
    }
  };

  const abrirContas = () => {
    cancelarCliqueConta();
    setContasAberto(true);
  };

  // O clique simples espera a janela do duplo clique antes de abrir o diálogo.
  const clicarConta = () => {
    if (cliqueConta.current !== null) return;
    cliqueConta.current = window.setTimeout(() => {
      cliqueConta.current = null;
      setContasAberto(true);
    }, 250);
  };

  const duploCliqueConta = () => {
    cancelarCliqueConta();
    void alternarConta();
  };

  async function alternarConta() {
    if (trocandoConta) return;
    const proxima = contas.find((c) => c.uid !== uid);
    if (!proxima) {
      mostrar('Nenhuma outra conta salva neste navegador.', 'info');
      return;
    }
    setTrocandoConta(proxima.uid);
    try {
      await trocar(proxima.uid);
    } finally {
      setTrocandoConta(null);
    }
  }

  const secundaria = pathname.startsWith('/nova')
    || pathname.startsWith('/editar')
    || pathname.startsWith('/finance/new')
    || pathname.startsWith('/finance/edit');

  const deAtual = retornoAtual(pathname, params.get('aba'), params.get('de'));

  // No mobile, telas secundárias cobrem o menu e travam o scroll de trás.
  useEffect(() => {
    if (!secundaria) return;
    const mq = window.matchMedia('(max-width: 1023px)');
    const anterior = document.body.style.overflow;
    const aplicar = () => {
      document.body.style.overflow = mq.matches ? 'hidden' : anterior;
    };
    aplicar();
    mq.addEventListener('change', aplicar);
    return () => {
      mq.removeEventListener('change', aplicar);
      document.body.style.overflow = anterior;
    };
  }, [secundaria]);

  // Ao trocar de conta, o chat de outra conta não pode continuar aberto.
  // Ignora a montagem inicial para não fechar a abertura automática.
  const uidAnterior = useRef(uid);
  useEffect(() => {
    if (uidAnterior.current === uid) return;
    uidAnterior.current = uid;
    setChatAberto(false);
  }, [uid]);

  useEffect(() => () => cancelarCliqueConta(), []);

  async function trocarPara(uidAlvo: string) {
    if (trocandoConta) return;
    if (uidAlvo === uid) {
      setContasAberto(false);
      return;
    }
    setTrocandoConta(uidAlvo);
    try {
      const ok = await trocar(uidAlvo);
      if (ok) setContasAberto(false);
    } finally {
      setTrocandoConta(null);
    }
  }

  const abrirChat = () => {
    preaquecerChat();
    setChatAberto(true);
  };

  return (
    <PrivacidadeProvider>
      <ShellProvider value={{ abrirChat, assistenteAberto: chatAberto, abrirContas, admin, nome }}>
        <Sidebar
          email={email}
          nome={nome}
          trocandoConta={trocandoConta}
          contasAberto={contasAberto}
          onClicarConta={clicarConta}
          onDuploCliqueConta={duploCliqueConta}
        />

        <div
          data-conteudo-lateral
          className={cx('lg:pl-[var(--sb-w)]', secundaria && 'tela-app max-lg:fixed max-lg:inset-0 max-lg:z-50 max-lg:overflow-y-auto max-lg:bg-background-full max-lg:h-[var(--vv-height,100dvh)] max-lg:top-[var(--vv-top,0px)] max-lg:bottom-auto')}
        >
          <div className={cx('mx-auto w-full max-w-[1180px] px-4 pt-0 lg:px-8 lg:pt-9', secundaria ? 'pb-[calc(var(--spacing)*26_+_env(safe-area-inset-bottom))] lg:pb-16' : 'pb-[calc(var(--spacing)*28_+_env(safe-area-inset-bottom))] lg:pb-16')}>
            <div key={`${uid}:${pathname}`} className={cx(!secundaria && 'animate-[page-in_220ms_ease-out] motion-reduce:animate-none')}>
              {secundaria
                ? children
                : <PullToRefresh onRefresh={atualizarDados}>{children}</PullToRefresh>}
            </div>
          </div>
        </div>

        <NavMobile
          iniciais={iniciaisConta}
          deAtual={deAtual}
          inerte={secundaria}
          onAlternarConta={() => { void alternarConta(); }}
        />

        {!secundaria && pathname !== '/assistente' ? (
          <ComTooltip rotulo='Abrir assistente'>
            <button
              type='button'
              onClick={abrirChat}
              onPointerEnter={preaquecerChat}
              onFocus={preaquecerChat}
              onTouchStart={preaquecerChat}
              aria-label='Abrir assistente'
              className='fixed bottom-[calc(var(--spacing)*19_+_env(safe-area-inset-bottom))] right-4 z-40 grid size-12 place-items-center rounded-full border border-accent-200 bg-accent-50 text-accent-700 shadow-lg transition hover:bg-accent-100 dark:border-accent-900 dark:bg-accent-900/70 dark:text-accent-300 dark:hover:bg-accent-900 lg:hidden'
            >
              <MagicStickLinear size={22} aria-hidden />
            </button>
          </ComTooltip>
        ) : null}

        {pathname !== '/assistente' ? (
          <button
            type='button'
            onClick={abrirChat}
            onPointerEnter={preaquecerChat}
            onFocus={preaquecerChat}
            className='fixed bottom-6 right-6 z-40 hidden items-center gap-2 rounded-full border border-accent-200 bg-accent-50 px-4 py-3 text-body-2-medium text-accent-700 shadow-lg transition hover:bg-accent-100 dark:border-accent-900 dark:bg-accent-900/70 dark:text-accent-300 dark:hover:bg-accent-900 lg:flex'
          >
            <MagicStickLinear size={18} aria-hidden />
            Assistente
          </button>
        ) : null}

        {chatAberto && pathname !== '/assistente' ? (
          <>
            <button
              type='button'
              aria-label='Fechar assistente'
              onClick={() => setChatAberto(false)}
              className='fixed inset-0 z-[55] hidden animate-[fade-in_180ms_ease-out] bg-background-overlay/55 backdrop-blur-[1px] motion-reduce:animate-none sm:block'
            />
            <ChatDinamico
              aberto
              painel
              onFechar={() => setChatAberto(false)}
            />
          </>
        ) : null}

        <DialogoContas
          aberto={contasAberto}
          onFechar={() => setContasAberto(false)}
          uid={uid}
          trocandoConta={trocandoConta}
          onTrocarPara={(alvo) => { void trocarPara(alvo); }}
        />
        <AtalhosProvider onAssistente={abrirChat} bloqueado={chatAberto || contasAberto} />
      </ShellProvider>
    </PrivacidadeProvider>
  );
}
