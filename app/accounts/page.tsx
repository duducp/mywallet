'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AddCircleLinear, Logout3Linear } from 'solar-icon-set';
import { supabase } from '@/lib/supabase';
import { useAccounts } from '@/lib/accounts';
import { Button } from '@/components/base/buttons/button';
import { AccountRow } from '@/components/auth/account-list';
import { Surface } from '@/components/ui/surface';
import { AccessScreen } from '@/components/auth/access-screen';
import { Skeleton } from '@/components/ui/skeleton';

export default function Accounts() {
  const router = useRouter();
  const { accounts, ready, switchTo, removeItem } = useAccounts();
  const [verifying, setVerificando] = useState(true);
  const [hasSession, setTemSessao] = useState(false);
  const [switchingNow, setTrocando] = useState<string | null>(null);
  const switchingRef = useRef(false);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession()
      .then(({ data }) => {
        if (!alive) return;
        setTemSessao(!!data.session);
        setVerificando(false);
      })
      .catch(() => { if (alive) setVerificando(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!ready || verifying) return;
    if (hasSession || accounts.length === 0) router.replace('/');
  }, [ready, verifying, hasSession, accounts.length, router]);

  async function signIn(uid: string) {
    if (switchingRef.current) return;
    switchingRef.current = true;
    setTrocando(uid);
    try {
      const ok = await switchTo(uid);
      if (ok) router.replace('/');
    } finally {
      switchingRef.current = false;
      setTrocando(null);
    }
  }

  if (!ready || verifying) {
    return (
      <div className='flex min-h-dvh w-full items-center justify-center px-4'>
        <div className='w-full max-w-[400px] space-y-3'>
          <Skeleton className='mx-auto size-12 rounded-2xl' />
          <Skeleton className='mx-auto h-6 w-40' />
          <Skeleton className='h-48 w-full rounded-3xl' />
        </div>
      </div>
    );
  }

  return (
    <AccessScreen title='Contas' description='Escolha uma conta salva neste navegador'>
      <Surface className='p-6 sm:p-7'>
          <ul aria-label='Contas salvas neste navegador' className='flex flex-col gap-2'>
            {accounts.map((account) => (
              <li key={account.uid}>
                <AccountRow
                  email={account.email}
                  loading={switchingNow === account.uid}
                  busy={switchingNow !== null}
                  description='Salva neste navegador'
                  action={
                    <div className='flex items-center gap-1'>
                      <Button
                        size='small'
                        variant='secondary'
                        onClick={() => signIn(account.uid)}
                        disabled={switchingNow !== null}
                        aria-busy={switchingNow === account.uid}
                        aria-label={`Entrar em ${account.email}`}
                      >
                        Entrar
                      </Button>
                      <Button
                        size='small'
                        variant='ghost'
                        leadingIcon={Logout3Linear}
                        onClick={() => removeItem(account.uid)}
                        disabled={switchingNow !== null}
                        aria-label={`Remover ${account.email} deste navegador`}
                      >
                        Remover
                      </Button>
                    </div>
                  }
                />
              </li>
            ))}
          </ul>

          <p className='mt-4 text-caption-1-regular text-text-tertiary'>
            Remover só esquece os tokens neste navegador; não desconecta outros aparelhos.
          </p>

          <div className='mt-5 flex flex-col gap-2 border-t border-separator-border pt-5'>
            <Button
              variant='secondary'
              leadingIcon={AddCircleLinear}
              onClick={() => router.push('/')}
              className='w-full'
            >
              Adicionar conta
            </Button>
            <Button variant='ghost' onClick={() => router.push('/')} className='w-full'>
              Ir para o login
            </Button>
          </div>
      </Surface>
    </AccessScreen>
  );
}
