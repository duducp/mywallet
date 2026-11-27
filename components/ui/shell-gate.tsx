'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { limparSessaoLocal } from '@/lib/cache';
import { precisaSegundoFator } from '@/lib/mfa';
import { AppShell } from '@/components/ui/app-shell';
import { Skeleton } from '@/components/ui/skeleton';
import { Surface } from '@/components/ui/surface';
import { Button } from '@/components/base/buttons/button';
import { Verificacao2FA } from '@/components/Verificacao2FA';

const SEM_SHELL = ['/redefinir-senha', '/adicionar-conta'];
type Estado = 'carregando' | 'anonimo' | 'mfa' | 'pronto' | 'indefinido';

export function ShellGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [estado, setEstado] = useState<Estado>('carregando');
  const [revisao, setRevisao] = useState(0);
  const [saindo, setSaindo] = useState(false);
  const geracao = useRef(0);
  const sessaoRef = useRef<Session | null>(null);

  useEffect(() => {
    let vivo = true;

    async function avaliar(s: Session | null) {
      if (!vivo) return;
      const minha = ++geracao.current;

      // Só mostra o conteúdo depois de uma avaliação concluída para a sessão atual.
      if (s && sessaoRef.current?.user.id !== s.user.id) setEstado('carregando');
      sessaoRef.current = s;
      setSession(s);

      if (!s) { setEstado('anonimo'); return; }

      try {
        const precisa = await precisaSegundoFator();
        if (!vivo || minha !== geracao.current) return;
        setEstado(precisa === null ? 'indefinido' : precisa ? 'mfa' : 'pronto');
      } catch {
        if (vivo && minha === geracao.current) setEstado('indefinido');
      }
    }

    supabase.auth.getSession()
      .then(({ data }) => avaliar(data.session))
      .catch(() => { if (vivo) setEstado('indefinido'); });
    const { data: sub } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === 'PASSWORD_RECOVERY') router.replace('/redefinir-senha');
      if (!s) limparSessaoLocal();
      avaliar(s);
    });
    return () => { vivo = false; sub.subscription.unsubscribe(); };
  }, [router, revisao]);

  if (estado === 'carregando') {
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

  const semShell = SEM_SHELL.includes(pathname);

  if (estado === 'indefinido' && !semShell) {
    return (
      <div className='flex min-h-dvh items-center justify-center px-4'>
        <Surface className='w-full max-w-sm p-6 text-center'>
          <p className='text-title-3-semibold text-text-primary'>Não foi possível verificar a segurança da sessão</p>
          <p className='mt-2 text-body-2-regular text-text-tertiary'>Confira sua conexão e tente de novo.</p>
          <Button className='mt-5 w-full' onClick={() => { setEstado('carregando'); setRevisao((n) => n + 1); }}>
            Tentar de novo
          </Button>
          <Button
            variant='ghost'
            className='mt-2 w-full'
            disabled={saindo}
            onClick={async () => {
              if (saindo) return;
              setSaindo(true);
              try {
                await supabase.auth.signOut();
              } finally {
                router.replace('/');
              }
            }}
          >
            {saindo ? 'Saindo…' : 'Sair'}
          </Button>
        </Surface>
      </div>
    );
  }

  if (estado === 'mfa' && !semShell) {
    return (
      <Verificacao2FA
        onVerificado={() => {
          setEstado('carregando');
          setRevisao((n) => n + 1);
        }}
      />
    );
  }
  if (semShell || !session) return <>{children}</>;
  return <AppShell email={session.user.email ?? ''} uid={session.user.id}>{children}</AppShell>;
}
