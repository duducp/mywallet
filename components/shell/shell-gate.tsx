'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { clearLocalSession } from '@/lib/local-session';
import { signOutAccount, useAccounts } from '@/lib/accounts';
import { needsSecondFactor } from '@/lib/mfa';
import { readMyProfile } from '@/lib/users';
import { AppShell } from '@/components/shell/app-shell';
import { PendingAccess } from '@/components/auth/PendingAccess';
import { Skeleton } from '@/components/ui/skeleton';
import { Surface } from '@/components/ui/surface';
import { Button } from '@/components/base/buttons/button';
import { TwoFactorCheck } from '@/components/auth/TwoFactorCheck';

const NO_SHELL = ['/reset-password'];
type State = 'carregando' | 'anonimo' | 'mfa' | 'pendente' | 'rejeitado' | 'pronto' | 'indefinido';

export function ShellGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { accounts, active } = useAccounts();
  const [session, setSession] = useState<Session | null>(null);
  const [state, setEstado] = useState<State>('carregando');
  const [admin, setAdmin] = useState(false);
  const [name, setNome] = useState('');
  const [revision, setRevisao] = useState(0);
  const [signingOut, setSaindo] = useState(false);
  const generation = useRef(0);
  const sessionRef = useRef<Session | null>(null);

  const verify = useCallback(() => setRevisao((n) => n + 1), []);

  const exit = useCallback(async () => {
    if (signingOut) return;
    setSaindo(true);
    try {
      const destination = await signOutAccount(accounts, active ?? session?.user.id ?? null);
      router.replace(destination);
    } finally {
      setSaindo(false);
    }
  }, [router, signingOut, accounts, active, session]);

  useEffect(() => {
    let alive = true;

    async function evaluate(s: Session | null) {
      if (!alive) return;
      const mine = ++generation.current;

      // Só mostra o conteúdo depois de uma avaliação concluída para a sessão atual.
      if (s && sessionRef.current?.user.id !== s.user.id) setEstado('carregando');
      sessionRef.current = s;
      setSession(s);

      if (!s) {
        setAdmin(false);
        setNome('');
        setEstado('anonimo');
        return;
      }

      try {
        const profile = await readMyProfile(s.user.id, s.user.email ?? '');
        if (!alive || mine !== generation.current) return;
        setAdmin(profile.admin);
        setNome(`${profile.nome} ${profile.sobrenome}`.trim());

        if (profile.status !== 'aprovado') {
          setEstado(profile.status === 'rejeitado' ? 'rejeitado' : 'pendente');
          return;
        }

        const needs = await needsSecondFactor();
        if (!alive || mine !== generation.current) return;
        setEstado(needs === null ? 'indefinido' : needs ? 'mfa' : 'pronto');
      } catch {
        if (alive && mine === generation.current) setEstado('indefinido');
      }
    }

    supabase.auth.getSession()
      .then(({ data }) => evaluate(data.session))
      .catch(() => { if (alive) setEstado('indefinido'); });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') router.replace('/reset-password');
      if (!s) clearLocalSession();
      evaluate(s);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [router, revision]);

  if (state === 'carregando') {
    return (
      <div className='flex min-h-dvh items-center justify-center px-4'>
        <div className='w-full max-w-sm space-y-3'>
          <Skeleton className='mx-auto size-12 rounded-2xl' />
          <Skeleton className='mx-auto h-6 w-40' />
          <Skeleton className='h-40 w-full rounded-3xl' />
        </div>
      </div>
    );
  }

  const noShell = NO_SHELL.includes(pathname);

  if ((state === 'pendente' || state === 'rejeitado') && !noShell) {
    return (
      <PendingAccess
        email={session?.user.email ?? ''}
        status={state}
        onVerify={verify}
        onExit={() => { void exit(); }}
        signingOut={signingOut}
      />
    );
  }

  if (state === 'indefinido' && !noShell) {
    return (
      <div className='flex min-h-dvh items-center justify-center px-4'>
        <Surface className='w-full max-w-sm p-6 text-center'>
          <p className='text-title-3-semibold text-text-primary'>Não foi possível verificar a segurança da sessão</p>
          <p className='mt-2 text-body-2-regular text-text-tertiary'>Confira sua conexão e tente de novo.</p>
          <Button className='mt-5 w-full' onClick={() => { setEstado('carregando'); setRevisao((n) => n + 1); }}>
            Tentar de novo
          </Button>
          <Button variant='ghost' className='mt-2 w-full' disabled={signingOut} onClick={() => { void exit(); }}>
            {signingOut ? 'Saindo…' : 'Sair'}
          </Button>
        </Surface>
      </div>
    );
  }

  if (state === 'mfa' && !noShell) {
    return (
      <TwoFactorCheck
        onVerified={() => {
          setEstado('carregando');
          setRevisao((n) => n + 1);
        }}
      />
    );
  }

  if (noShell || !session) return <>{children}</>;
  return <AppShell email={session.user.email ?? ''} name={name} uid={session.user.id} admin={admin}>{children}</AppShell>;
}
