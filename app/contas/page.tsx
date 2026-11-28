'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AddCircleLinear, Logout3Linear } from 'solar-icon-set';
import { supabase } from '@/lib/supabase';
import { useContas } from '@/lib/contas';
import { Button } from '@/components/base/buttons/button';
import { LogoMyWallet } from '@/components/ui/logo';
import { LinhaConta } from '@/components/ui/lista-contas';
import { Surface } from '@/components/ui/surface';
import { Skeleton } from '@/components/ui/skeleton';
import { TemaControl } from '@/components/ui/tema-control';

export default function Contas() {
  const router = useRouter();
  const { contas, pronto, trocar, remover } = useContas();
  const [verificando, setVerificando] = useState(true);
  const [temSessao, setTemSessao] = useState(false);
  const [trocando, setTrocando] = useState<string | null>(null);
  const trocandoRef = useRef(false);

  useEffect(() => {
    let vivo = true;
    supabase.auth.getSession()
      .then(({ data }) => {
        if (!vivo) return;
        setTemSessao(!!data.session);
        setVerificando(false);
      })
      .catch(() => { if (vivo) setVerificando(false); });
    return () => { vivo = false; };
  }, []);

  useEffect(() => {
    if (!pronto || verificando) return;
    if (temSessao || contas.length === 0) router.replace('/');
  }, [pronto, verificando, temSessao, contas.length, router]);

  async function entrar(uid: string) {
    if (trocandoRef.current) return;
    trocandoRef.current = true;
    setTrocando(uid);
    try {
      const ok = await trocar(uid);
      if (ok) router.replace('/');
    } finally {
      trocandoRef.current = false;
      setTrocando(null);
    }
  }

  if (!pronto || verificando) {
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
    <div className='flex min-h-dvh w-full items-center justify-center px-4 pb-[calc(var(--spacing)*10_+_env(safe-area-inset-bottom))] pt-[calc(var(--spacing)*10_+_env(safe-area-inset-top))]'>
      <div className='w-full max-w-[400px]'>
        <div className='mb-8 flex flex-col items-center text-center'>
          <div className='mb-4 grid size-12 place-items-center rounded-2xl bg-accent-600 text-text-white shadow-sm'>
            <LogoMyWallet size={24} />
          </div>
          <h1 className='text-title-2-semibold text-text-primary'>Contas</h1>
          <p className='mt-1 text-body-regular text-text-secondary'>Escolha uma conta salva neste navegador</p>
        </div>

        <Surface className='p-6 sm:p-7'>
          <ul aria-label='Contas salvas neste navegador' className='flex flex-col gap-2'>
            {contas.map((conta) => (
              <li key={conta.uid}>
                <LinhaConta
                  email={conta.email}
                  carregando={trocando === conta.uid}
                  ocupado={trocando !== null}
                  descricao='Salva neste navegador'
                  acao={
                    <div className='flex items-center gap-1'>
                      <Button
                        size='small'
                        variant='secondary'
                        onClick={() => entrar(conta.uid)}
                        disabled={trocando !== null}
                        aria-busy={trocando === conta.uid}
                        aria-label={`Entrar em ${conta.email}`}
                      >
                        Entrar
                      </Button>
                      <Button
                        size='small'
                        variant='ghost'
                        leadingIcon={Logout3Linear}
                        onClick={() => remover(conta.uid)}
                        disabled={trocando !== null}
                        aria-label={`Remover ${conta.email} deste navegador`}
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

        <div className='mt-6'>
          <TemaControl expandir />
        </div>
      </div>
    </div>
  );
}
