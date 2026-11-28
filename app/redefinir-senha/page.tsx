'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogoMyWallet } from '@/components/ui/logo';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

export default function RedefinirSenha() {
  const router = useRouter();
  const { mostrar } = useToast();
  const senhaRef = useRef<HTMLInputElement>(null);
  const confRef = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState<'verificando' | 'ok' | 'invalido'>('verificando');
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);

  // O link do e-mail traz um token que o Supabase transforma em sessão temporária.
  // Sem sessão, o link é inválido ou expirou.
  useEffect(() => {
    let vivo = true;
    supabase.auth.getSession().then(({ data }) => {
      if (vivo) setEstado(data.session ? 'ok' : 'invalido');
    });
    return () => { vivo = false; };
  }, []);

  async function salvar() {
    setAviso('');
    const s1 = senhaRef.current?.value ?? '';
    const s2 = confRef.current?.value ?? '';
    if (s1.length < 8) { setAviso('A senha precisa ter pelo menos 8 caracteres.'); return; }
    if (s1 !== s2) { setAviso('As senhas não conferem.'); return; }
    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: s1 });
    if (error) { setAviso('Não foi possível alterar: ' + error.message); setSalvando(false); return; }
    mostrar('Senha alterada!', 'sucesso');
    router.push('/');
  }

  if (estado === 'verificando') {
    return (
      <div className='flex min-h-dvh items-center justify-center px-4'>
        <div className='w-full max-w-sm space-y-3'>
          <Skeleton className='mx-auto size-12 rounded-2xl' />
          <Skeleton className='mx-auto h-6 w-40' />
          <Skeleton className='h-56 w-full rounded-3xl' />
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
          <h1 className='text-title-2-semibold text-text-primary'>Redefinir senha</h1>
        </div>

        {estado === 'invalido' && (
          <Surface className='p-6'>
            <p className='text-body-regular text-text-secondary'>
              Este link é inválido ou já expirou. Volte ao login e peça um novo em “Esqueci minha senha”.
            </p>
            <Button onClick={() => router.push('/')} className='mt-5 w-full'>Voltar ao login</Button>
          </Surface>
        )}

        {estado === 'ok' && (
          <Surface className='p-6 sm:p-7'>
            <p className='mb-5 text-body-2-regular text-text-secondary'>Escolha uma nova senha para sua conta.</p>
            <div className='flex flex-col gap-4'>
              <Input ref={senhaRef} label='Nova senha' type='password' autoComplete='new-password' placeholder='Mínimo 8 caracteres' />
              <Input ref={confRef} label='Repita a nova senha' type='password' autoComplete='new-password' placeholder='Repita a senha' />
            </div>

            {aviso && <div role='alert' className='mt-4 rounded-xl border border-border-error-default/40 bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>{aviso}</div>}

            <Button onClick={salvar} disabled={salvando} className='mt-6 w-full'>
              {salvando ? <><Spinner className='me-1.5' /> Salvando</> : 'Salvar nova senha'}
            </Button>
          </Surface>
        )}
      </div>
    </div>
  );
}
