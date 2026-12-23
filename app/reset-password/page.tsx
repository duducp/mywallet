'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Surface } from '@/components/ui/surface';
import { AccessScreen } from '@/components/auth/access-screen';
import { LoadingLabel } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { ErrorAlert } from '@/components/ui/error-alert';

export default function ResetPassword() {
  const router = useRouter();
  const { show } = useToast();
  const passwordRef = useRef<HTMLInputElement>(null);
  const confRef = useRef<HTMLInputElement>(null);
  const [state, setEstado] = useState<'verificando' | 'ok' | 'invalido'>('verificando');
  const [notice, setAviso] = useState('');
  const [saving, setSalvando] = useState(false);

  // O link do e-mail traz um token que o Supabase transforma em sessão temporária.
  // Sem sessão, o link é inválido ou expirou.
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) setEstado(data.session ? 'ok' : 'invalido');
    });
    return () => { alive = false; };
  }, []);

  async function save() {
    setAviso('');
    const s1 = passwordRef.current?.value ?? '';
    const s2 = confRef.current?.value ?? '';
    if (s1.length < 8) { setAviso('A senha precisa ter pelo menos 8 caracteres.'); return; }
    if (s1 !== s2) { setAviso('As senhas não conferem.'); return; }
    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: s1 });
    if (error) { setAviso('Não foi possível alterar: ' + error.message); setSalvando(false); return; }
    show('Senha alterada!', 'sucesso');
    router.push('/');
  }

  if (state === 'verificando') {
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
    <AccessScreen title='Redefinir senha'>
        {state === 'invalido' && (
          <Surface className='p-6'>
            <p className='text-body-regular text-text-secondary'>
              Este link é inválido ou já expirou. Volte ao login e peça um novo em “Esqueci minha senha”.
            </p>
            <Button onClick={() => router.push('/')} className='mt-5 w-full'>Voltar ao login</Button>
          </Surface>
        )}

        {state === 'ok' && (
          <Surface className='p-6 sm:p-7'>
            <p className='mb-5 text-body-2-regular text-text-secondary'>Escolha uma nova senha para sua conta.</p>
            <div className='flex flex-col gap-4'>
              <Input ref={passwordRef} label='Nova senha' type='password' autoComplete='new-password' placeholder='Mínimo 8 caracteres' />
              <Input ref={confRef} label='Repita a nova senha' type='password' autoComplete='new-password' placeholder='Repita a senha' />
            </div>

            {notice && <ErrorAlert className='mt-4'>{notice}</ErrorAlert>}

            <Button onClick={save} disabled={saving} className='mt-6 w-full'>
              <LoadingLabel loading={saving} text='Salvando'>Salvar nova senha</LoadingLabel>
            </Button>
          </Surface>
        )}
    </AccessScreen>
  );
}
