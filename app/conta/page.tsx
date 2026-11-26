'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiArrowLeftLine } from '@remixicon/react';
import { supabase } from '@/lib/supabase';
import { useSessao } from '@/lib/useSessao';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';

export default function Conta() {
  const router = useRouter();
  const pronto = useSessao();
  const atualRef = useRef<HTMLInputElement>(null);
  const novaRef = useRef<HTMLInputElement>(null);
  const confRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [aviso, setAviso] = useState('');
  const [ok, setOk] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!pronto) return;
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ''));
  }, [pronto]);

  async function trocar() {
    setAviso(''); setOk('');
    const atual = atualRef.current?.value ?? '';
    const nova = novaRef.current?.value ?? '';
    const conf = confRef.current?.value ?? '';
    if (!atual || !nova || !conf) { setAviso('Preencha os três campos.'); return; }
    if (nova.length < 8) { setAviso('A nova senha precisa ter pelo menos 8 caracteres.'); return; }
    if (nova !== conf) { setAviso('A confirmação não confere com a nova senha.'); return; }
    if (nova === atual) { setAviso('A nova senha precisa ser diferente da atual.'); return; }
    if (!email) { setAviso('Não consegui identificar sua conta. Entre de novo.'); return; }

    setSalvando(true);
    // confere a senha atual antes de trocar
    const { error: eAtual } = await supabase.auth.signInWithPassword({ email, password: atual });
    if (eAtual) { setAviso('Senha atual incorreta.'); setSalvando(false); return; }

    const { error } = await supabase.auth.updateUser({ password: nova });
    if (error) { setAviso('Não foi possível alterar: ' + error.message); setSalvando(false); return; }

    // desconecta os outros aparelhos, mantendo este
    await supabase.auth.signOut({ scope: 'others' });
    [atualRef, novaRef, confRef].forEach((r) => { if (r.current) r.current.value = ''; });
    setOk('Senha alterada. Os outros aparelhos conectados foram desconectados.');
    setSalvando(false);
  }

  if (!pronto) return null;

  return (
    <div className='mx-auto flex min-h-[calc(100dvh-56px)] w-full max-w-[560px] flex-col'>
      <div className='mb-6 flex items-center gap-3'>
        <Button variant='secondary' size='small' iconOnly leadingIcon={RiArrowLeftLine} onClick={() => router.push('/')} aria-label='Voltar' />
        <div>
          <h1 className='text-title-3-semibold text-text-primary'>Minha conta</h1>
          {email && <p className='text-body-2-regular text-text-tertiary'>{email}</p>}
        </div>
      </div>

      <div className='rounded-3xl border border-border-button-default bg-background-secondary-default p-6 shadow-card'>
        <h2 className='text-title-3-semibold text-text-primary'>Trocar senha</h2>
        <p className='mt-1 text-body-2-regular text-text-tertiary'>Os outros aparelhos conectados serão desconectados.</p>

        <div className='mt-5 flex flex-col gap-4'>
          <Input ref={atualRef} label='Senha atual' type='password' autoComplete='current-password' placeholder='Sua senha atual' />
          <Input ref={novaRef} label='Nova senha' type='password' autoComplete='new-password' placeholder='Mínimo 8 caracteres' />
          <Input ref={confRef} label='Repita a nova senha' type='password' autoComplete='new-password' placeholder='Repita a senha' />
        </div>

        {aviso && <div role='alert' className='mt-4 rounded-lg bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>{aviso}</div>}
        {ok && <div className='mt-4 rounded-lg bg-background-tertiary-default px-3 py-2 text-body-2-regular text-text-secondary'>{ok}</div>}
      </div>

      <div className='mt-auto pt-6'>
        <Button onClick={trocar} disabled={salvando} className='w-full'>
          {salvando ? 'Salvando...' : 'Alterar senha'}
        </Button>
      </div>
    </div>
  );
}
