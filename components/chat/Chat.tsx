'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  CloseCircleLinear,
  MagicStickLinear,
  MaximizeLinear,
  PenNewSquareLinear,
  SettingsLinear,
} from 'solar-icon-set';
import { useAuiState } from '@assistant-ui/react';
import { supabase } from '@/lib/supabase';
import { clearFinanceCache } from '@/lib/finance-cache';
import { cx } from '@/utils/cx';
import { IconButton } from '@/components/ui/icon-button';
import { PageHeader } from '@/components/ui/page-header';
import { PrivacyButton } from '@/components/ui/privacy-button';
import { Skeleton } from '@/components/ui/skeleton';
import { ChatRuntimeProvider } from '@/components/chat/runtime-provider';
import { ActionsProvider, useActions, type Usage } from '@/components/chat/actions';
import { AssistantPreferences } from '@/components/chat/preferences';
import { Thread } from '@/components/chat/thread';

type ChatProps = {
  isOpen?: boolean;
  onClose?: () => void;
  onDataChanged?: () => void;
  fullPage?: boolean;
  panel?: boolean;
};

// Cabeçalho do painel flutuante: compacto, com o ícone da marca e o botão de
// fechar. Na página, o topo usa o `PageHeader` padrão do app.
function Top({
  onClose,
  onExpand,
  onPreferences,
}: {
  onClose: () => void;
  onExpand?: () => void;
  onPreferences: () => void;
}) {
  const { usage, newConversation } = useActions();
  const running = useAuiState((s) => s.thread.isRunning);
  const hasMessages = useAuiState((s) => s.thread.messages.length > 0);
  const remainingHour = usage ? usage.hora.limite - usage.hora.usadas : null;

  return (
    <div className='flex items-center justify-between gap-3 border-b border-separator-border px-4 pb-3 pt-[max(calc(var(--spacing)*3),env(safe-area-inset-top))]'>
      <div className='flex min-w-0 items-center gap-2.5'>
        <div className='grid size-8 shrink-0 place-items-center rounded-lg bg-accent-600 text-text-white'>
          <MagicStickLinear size={16} />
        </div>
        <div className='min-w-0'>
          <strong className='block truncate text-body-medium text-text-primary'>Assistente</strong>
          <div
            className='truncate text-caption-1-regular text-text-tertiary'
            title={
              remainingHour != null && remainingHour <= 8
                ? `Restam ${remainingHour} mensagens nesta hora`
                : 'Lançamentos e carteira'
            }
          >
            {remainingHour != null && remainingHour <= 8
              ? `Restam ${remainingHour} nesta hora`
              : 'Lançamentos e carteira'}
          </div>
        </div>
      </div>
      <div className='flex shrink-0 items-center gap-1'>
        <IconButton
          icon={SettingsLinear}
          label='Preferências do assistente'
          onClick={onPreferences}
        />
        <PrivacyButton />
        {hasMessages ? (
          <IconButton
            icon={PenNewSquareLinear}
            label={running ? 'Nova conversa (indisponível durante a resposta)' : 'Nova conversa'}
            onClick={newConversation}
            disabled={running}
          />
        ) : null}
        {onExpand ? (
          <IconButton
            icon={MaximizeLinear}
            label={running ? 'Expandir (indisponível durante a resposta)' : 'Expandir para a página do assistente'}
            onClick={onExpand}
            disabled={running}
            className='hidden sm:grid'
          />
        ) : null}
        <IconButton icon={CloseCircleLinear} label='Fechar' onClick={onClose} />
      </div>
    </div>
  );
}

// Página do assistente: usa o mesmo `PageHeader` das demais telas (faixa
// grudada no topo, com o fundo do app), em vez de um cabeçalho próprio.
function PageHeaderBlock({
  onClose,
  onPreferences,
}: {
  onClose: () => void;
  onPreferences: () => void;
}) {
  const { usage, newConversation } = useActions();
  const running = useAuiState((s) => s.thread.isRunning);
  const hasMessages = useAuiState((s) => s.thread.messages.length > 0);
  const remainingHour = usage ? usage.hora.limite - usage.hora.usadas : null;

  return (
    <PageHeader
      assistant={false}
      title='Assistente'
      subtitle={
        remainingHour != null && remainingHour <= 8
          ? `Restam ${remainingHour} nesta hora`
          : 'Lançamentos e carteira'
      }
      back
      backOnDesktop
      onBack={onClose}
      actions={
        <>
          <IconButton
            icon={SettingsLinear}
            label='Preferências do assistente'
            onClick={onPreferences}
          />
          {hasMessages ? (
            <IconButton
              icon={PenNewSquareLinear}
              label={running ? 'Nova conversa (indisponível durante a resposta)' : 'Nova conversa'}
              onClick={newConversation}
              disabled={running}
            />
          ) : null}
        </>
      }
    />
  );
}

export default function Chat({
  isOpen = true,
  onClose = () => {},
  onDataChanged = () => {
    // O assistente grava com telas desmontadas: o cache financeiro antigo não
    // pode vencer a próxima montagem da Home.
    clearFinanceCache();
    window.dispatchEvent(new Event('mywallet:refresh-data'));
  },
  fullPage = false,
  panel = false,
}: ChatProps) {
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  const [usage, setUso] = useState<Usage | null>(null);
  const [prefsOpen, setPrefsAberto] = useState(false);

  const router = useRouter();
  const path = usePathname();

  const navigate = useCallback((destination: string) => {
    if (!fullPage) onClose();
    if (destination !== path) router.push(destination);
  }, [fullPage, onClose, router, path]);

  const expand = () => {
    onClose();
    router.push('/assistant');
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
  }, []);

  const loadUsage = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const r = await fetch('/api/chat', { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setUso(await r.json());
    } catch {
      // Sem contador: o assistente segue funcionando.
    }
  }, []);

  useEffect(() => {
    if (uid) void loadUsage();
  }, [uid, loadUsage]);

  useEffect(() => {
    if (!fullPage) router.prefetch('/assistant');
  }, [fullPage, router]);

  if (!fullPage && !isOpen) return null;

  const rootEl = fullPage
    ? 'assistant-page flex flex-col bg-background-full'
    : panel
      ? 'chat-enter fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[400px] sm:border-l sm:border-separator-border sm:shadow-xl max-sm:h-[var(--vv-height,100dvh)] max-sm:top-[var(--vv-top,0px)] max-sm:bottom-auto'
      : 'chat-enter fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-border-button-default sm:shadow-xl max-sm:h-[var(--vv-height,100dvh)] max-sm:top-[var(--vv-top,0px)] max-sm:bottom-auto';

  const width = fullPage ? 'w-full' : '';
  const column = fullPage ? 'mx-auto w-full max-w-[900px]' : '';

  // Sessão ainda resolvendo ou ausente: mantém o casco com uma saída visível
  // em vez de sumir silenciosamente.
  if (uid === undefined || uid === null) {
    return (
      <div className={rootEl} data-no-ptr>
        <div className={cx('flex min-h-0 flex-1 flex-col', width)}>
          {fullPage ? (
            <PageHeader
              assistant={false}
              title='Assistente'
              subtitle='Lançamentos e carteira'
              back
              backOnDesktop
              onBack={onClose}
              privacy={false}
            />
          ) : (
            <div className='flex items-center justify-between gap-3 border-b border-separator-border px-4 pb-3 pt-[max(calc(var(--spacing)*3),env(safe-area-inset-top))]'>
              <div className='flex min-w-0 items-center gap-2.5'>
                <div className='grid size-8 shrink-0 place-items-center rounded-lg bg-accent-600 text-text-white'>
                  <MagicStickLinear size={16} />
                </div>
                <strong className='block truncate text-body-medium text-text-primary'>Assistente</strong>
              </div>
              <IconButton icon={CloseCircleLinear} label='Fechar' onClick={onClose} />
            </div>
          )}
          <div className={cx('flex min-h-0 flex-1 flex-col', column)}>
          {uid === undefined ? (
            <div role='status' className='flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6'>
              <Skeleton className='h-4 w-40' />
              <span className='text-caption-1-regular text-text-tertiary'>Carregando assistente…</span>
            </div>
          ) : (
            <div className='flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center'>
              <p className='text-body-2-medium text-text-primary'>Sua sessão expirou.</p>
              <p className='text-caption-1-regular text-text-tertiary'>Entre de novo para continuar.</p>
              <Link
                href='/'
                className='rounded-full bg-button-primary px-4 py-2 text-body-2-medium text-text-white'
              >
                Entrar de novo
              </Link>
            </div>
          )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <ChatRuntimeProvider uid={uid} onDataChanged={onDataChanged} onUsage={() => void loadUsage()}>
        <ActionsProvider uid={uid} usage={usage} onDataChanged={onDataChanged} onNavigate={navigate}>
          <div className={rootEl} data-no-ptr>
            <div className={cx('flex min-h-0 flex-1 flex-col', width)}>
              {fullPage ? (
                <PageHeaderBlock
                  onClose={onClose}
                  onPreferences={() => setPrefsAberto(true)}
                />
              ) : (
                <Top
                  onClose={onClose}
                  onExpand={expand}
                  onPreferences={() => setPrefsAberto(true)}
                />
              )}
              <div className={cx('flex min-h-0 flex-1 flex-col', column)}>
                <Thread />
              </div>
            </div>
          </div>
        </ActionsProvider>
      </ChatRuntimeProvider>
      <AssistantPreferences isOpen={prefsOpen} onClose={() => setPrefsAberto(false)} />
    </>
  );
}
