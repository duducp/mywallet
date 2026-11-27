'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { limparSessaoLocal } from '@/lib/cache';
import { AppShell } from '@/components/ui/app-shell';
import { Skeleton } from '@/components/ui/skeleton';

const SEM_SHELL = ['/redefinir-senha', '/adicionar-conta'];

export function ShellGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCarregando(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === 'PASSWORD_RECOVERY') router.replace('/redefinir-senha');
      if (!s) limparSessaoLocal();
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  if (carregando) {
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

  if (SEM_SHELL.includes(pathname) || !session) return <>{children}</>;
  return <AppShell email={session.user.email ?? ''} uid={session.user.id}>{children}</AppShell>;
}
