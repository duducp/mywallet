'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useSearchParams } from 'next/navigation';
import { MagicStickLinear } from 'solar-icon-set';
import { refreshData } from '@/lib/refresh';
import { currentReturn } from '@/lib/return-to';
import { PrivacyProvider } from '@/lib/privacy';
import { useAccounts } from '@/lib/accounts';
import { initials as userInitials } from '@/lib/users';
import { cx } from '@/utils/cx';
import { PullToRefresh } from '@/components/shell/pull-to-refresh';
import { WithTooltip } from '@/components/ui/icon-button';
import { useToast } from '@/components/ui/toast';
import { ShellProvider } from '@/components/shell/shell-context';
import { Sidebar } from '@/components/shell/sidebar';
import { ShortcutsProvider } from '@/components/shell/shortcuts-provider';
import { NavMobile } from '@/components/shell/nav-mobile';
import { AccountsDialog } from '@/components/shell/accounts-dialog';
import { useChatAutostart } from '@/components/shell/use-chat-autostart';

const DynamicChat = dynamic(() => import('@/components/chat/Chat'), {
  ssr: false,
  loading: () => (
    <div data-no-ptr className='fixed inset-0 z-[60] grid place-items-center bg-background-primary-default sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:rounded-3xl sm:border sm:border-border-button-default sm:shadow-xl'>
      <span className='text-caption-1-regular text-text-tertiary'>Carregando assistente…</span>
    </div>
  ),
});

// `next/dynamic` no App Router não expõe `preload`; preaquecemos pelo mesmo
// módulo (mesmos chunks) num import direto que nunca quebra a abertura.
const loadChat = () => import('@/components/chat/Chat').catch(() => {});
const prewarmChat = () => {
  void loadChat();
};

export function AppShell({ email, name = '', uid, admin, children }: { email: string; name?: string; uid: string; admin: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const { accounts, switchTo } = useAccounts();
  const { show } = useToast();
  const [chatOpen, setChatAberto] = useState(false);
  const inForm = /\/(new|edit|finance\/new|finance\/edit)(\/|$)/.test(pathname);

  useChatAutostart(pathname, inForm, () => setChatAberto(true));

  const [accountsOpen, setContasAberto] = useState(false);
  const [switchingAccount, setTrocandoConta] = useState<string | null>(null);
  const accountClick = useRef<number | null>(null);
  const accountInitials = userInitials({ nome: name, sobrenome: '', email });

  const cancelAccountClick = () => {
    if (accountClick.current !== null) {
      window.clearTimeout(accountClick.current);
      accountClick.current = null;
    }
  };

  const openAccounts = () => {
    cancelAccountClick();
    setContasAberto(true);
  };

  // O clique simples espera a janela do duplo clique antes de abrir o diálogo.
  const clickAccount = () => {
    if (accountClick.current !== null) return;
    accountClick.current = window.setTimeout(() => {
      accountClick.current = null;
      setContasAberto(true);
    }, 250);
  };

  const doubleClickAccount = () => {
    cancelAccountClick();
    void switchAccount();
  };

  async function switchAccount() {
    if (switchingAccount) return;
    const nextItem = accounts.find((c) => c.uid !== uid);
    if (!nextItem) {
      show('Nenhuma outra conta salva neste navegador.', 'info');
      return;
    }
    setTrocandoConta(nextItem.uid);
    try {
      await switchTo(nextItem.uid);
    } finally {
      setTrocandoConta(null);
    }
  }

  const secondary = pathname.startsWith('/new')
    || pathname.startsWith('/edit')
    || pathname.startsWith('/finance/new')
    || pathname.startsWith('/finance/edit');

  const currentFrom = currentReturn(pathname, params.get('tab'), params.get('from'));

  // No mobile, telas secundárias cobrem o menu e travam o scroll de trás.
  useEffect(() => {
    if (!secondary) return;
    const mq = window.matchMedia('(max-width: 1023px)');
    const previous = document.body.style.overflow;
    const apply = () => {
      document.body.style.overflow = mq.matches ? 'hidden' : previous;
    };
    apply();
    mq.addEventListener('change', apply);
    return () => {
      mq.removeEventListener('change', apply);
      document.body.style.overflow = previous;
    };
  }, [secondary]);

  // Ao trocar de conta, o chat de outra conta não pode continuar aberto.
  // Ignora a montagem inicial para não fechar a abertura automática.
  const previousUid = useRef(uid);
  useEffect(() => {
    if (previousUid.current === uid) return;
    previousUid.current = uid;
    setChatAberto(false);
  }, [uid]);

  useEffect(() => () => cancelAccountClick(), []);

  async function switchToUid(targetUid: string) {
    if (switchingAccount) return;
    if (targetUid === uid) {
      setContasAberto(false);
      return;
    }
    setTrocandoConta(targetUid);
    try {
      const ok = await switchTo(targetUid);
      if (ok) setContasAberto(false);
    } finally {
      setTrocandoConta(null);
    }
  }

  const openChat = () => {
    prewarmChat();
    setChatAberto(true);
  };

  return (
    <PrivacyProvider>
      <ShellProvider value={{ openChat, assistantOpen: chatOpen, openAccounts, admin, name }}>
        <Sidebar
          email={email}
          name={name}
          switchingAccount={switchingAccount}
          accountsOpen={accountsOpen}
          onClickAccount={clickAccount}
          onDoubleClickAccount={doubleClickAccount}
        />

        <div
          data-side-content
          className={cx('lg:pl-[var(--sb-w)]', secondary && 'app-screen max-lg:fixed max-lg:inset-0 max-lg:z-50 max-lg:overflow-y-auto max-lg:bg-background-full max-lg:h-[var(--vv-height,100dvh)] max-lg:top-[var(--vv-top,0px)] max-lg:bottom-auto')}
        >
          <div className={cx('mx-auto w-full max-w-[1180px] px-4 pt-0 lg:px-8 lg:pt-9', secondary ? 'pb-[calc(var(--spacing)*26_+_env(safe-area-inset-bottom))] lg:pb-16' : 'pb-[calc(var(--spacing)*28_+_env(safe-area-inset-bottom))] lg:pb-16')}>
            <div key={`${uid}:${pathname}`} className={cx(!secondary && 'animate-[page-in_220ms_ease-out] motion-reduce:animate-none')}>
              {secondary
                ? children
                : <PullToRefresh onRefresh={refreshData}>{children}</PullToRefresh>}
            </div>
          </div>
        </div>

        <NavMobile
          initials={accountInitials}
          currentFrom={currentFrom}
          inert={secondary}
          onSwitchAccount={() => { void switchAccount(); }}
        />

        {!secondary && pathname !== '/assistant' ? (
          <WithTooltip label='Abrir assistente'>
            <button
              type='button'
              onClick={openChat}
              onPointerEnter={prewarmChat}
              onFocus={prewarmChat}
              onTouchStart={prewarmChat}
              aria-label='Abrir assistente'
              className='fixed bottom-[calc(var(--spacing)*19_+_env(safe-area-inset-bottom))] right-4 z-40 grid size-12 place-items-center rounded-full border border-accent-200 bg-accent-50 text-accent-700 shadow-lg transition hover:bg-accent-100 dark:border-accent-900 dark:bg-accent-900/70 dark:text-accent-300 dark:hover:bg-accent-900 lg:hidden'
            >
              <MagicStickLinear size={22} aria-hidden />
            </button>
          </WithTooltip>
        ) : null}

        {pathname !== '/assistant' ? (
          <button
            type='button'
            onClick={openChat}
            onPointerEnter={prewarmChat}
            onFocus={prewarmChat}
            className='fixed bottom-6 right-6 z-40 hidden items-center gap-2 rounded-full border border-accent-200 bg-accent-50 px-4 py-3 text-body-2-medium text-accent-700 shadow-lg transition hover:bg-accent-100 dark:border-accent-900 dark:bg-accent-900/70 dark:text-accent-300 dark:hover:bg-accent-900 lg:flex'
          >
            <MagicStickLinear size={18} aria-hidden />
            Assistente
          </button>
        ) : null}

        {chatOpen && pathname !== '/assistant' ? (
          <>
            <button
              type='button'
              aria-label='Fechar assistente'
              onClick={() => setChatAberto(false)}
              className='fixed inset-0 z-[55] hidden animate-[fade-in_180ms_ease-out] bg-background-overlay/55 backdrop-blur-[1px] motion-reduce:animate-none sm:block'
            />
            <DynamicChat
              isOpen
              panel
              onClose={() => setChatAberto(false)}
            />
          </>
        ) : null}

        <AccountsDialog
          isOpen={accountsOpen}
          onClose={() => setContasAberto(false)}
          uid={uid}
          switchingAccount={switchingAccount}
          onSwitchTo={(target) => { void switchToUid(target); }}
        />
        <ShortcutsProvider onAssistant={openChat} blocked={chatOpen || accountsOpen} />
      </ShellProvider>
    </PrivacyProvider>
  );
}
