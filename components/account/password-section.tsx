'use client';

import { useRef, useState } from 'react';
import { createVerificationClient, supabase } from '@/lib/supabase';
import { useAccounts } from '@/lib/accounts';
import { Button } from '@/components/base/buttons/button';
import { LinkButton } from '@/components/base/buttons/link-button';
import { Input } from '@/components/base/input/input';
import { Surface } from '@/components/ui/surface';
import { LoadingLabel } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { TotpSecurity } from '@/components/auth/TotpSecurity';
import { PasskeySecurity } from '@/components/auth/PasskeySecurity';
import { ErrorAlert } from '@/components/ui/error-alert';

export function PasswordSection() {
  const { show } = useToast();
  const { accounts, active } = useAccounts();
  const email = accounts.find((c) => c.uid === active)?.email ?? '';
  const currentRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLInputElement>(null);
  const confRef = useRef<HTMLInputElement>(null);
  const [notice, setAviso] = useState('');
  const [saving, setSalvando] = useState(false);
  const [showPasswords, setMostrarSenhas] = useState(false);

  async function switchTo() {
    setAviso('');
    const current = currentRef.current?.value ?? '';
    const newItem = newRef.current?.value ?? '';
    const conf = confRef.current?.value ?? '';
    if (!current || !newItem || !conf) { setAviso('Preencha os três campos.'); return; }
    if (newItem.length < 8) { setAviso('A nova senha precisa ter pelo menos 8 caracteres.'); return; }
    if (newItem !== conf) { setAviso('A confirmação não confere com a nova senha.'); return; }
    if (newItem === current) { setAviso('A nova senha precisa ser diferente da atual.'); return; }
    if (!email) { setAviso('Não consegui identificar sua conta. Entre de novo.'); return; }

    setSalvando(true);
    // Confere a senha num cliente descartável: `signInWithPassword` no cliente
    // principal substituiria a sessão AAL2 por uma AAL1 e abriria a tela de 2FA.
    const verifier = createVerificationClient();
    let passwordMatches = false;
    try {
      const { error: currentError } = await verifier.auth.signInWithPassword({ email, password: current });
      passwordMatches = !currentError;
    } finally {
      // Revoga a sessão criada só para a conferência; a sessão atual não muda.
      await verifier.auth.signOut();
    }
    if (!passwordMatches) { setAviso('Senha atual incorreta.'); setSalvando(false); return; }

    const { error } = await supabase.auth.updateUser({ password: newItem });
    if (error) { setAviso('Não foi possível alterar: ' + error.message); setSalvando(false); return; }

    // desconecta os outros aparelhos, mantendo este
    await supabase.auth.signOut({ scope: 'others' });
    [currentRef, newRef, confRef].forEach((r) => { if (r.current) r.current.value = ''; });
    show('Senha alterada. Os outros aparelhos conectados foram desconectados.', 'sucesso');
    setSalvando(false);
  }

  return (
    <>
      <TotpSecurity />
      <PasskeySecurity className='mt-4' />

      <Surface className='mt-4 p-6'>
        <h2 className='text-title-3-semibold text-text-primary'>Trocar senha</h2>
        <p className='mt-1 text-body-2-regular text-text-tertiary'>Os outros aparelhos conectados serão desconectados.</p>

        <div className='mt-4 flex items-center justify-between gap-3'>
          <p className='text-caption-1-regular text-text-tertiary'>Mínimo de 8 caracteres.</p>
          <LinkButton
            variant='secondary'
            size='small'
            onClick={() => setMostrarSenhas((v) => !v)}
            className='bg-transparent hover:bg-transparent'
          >
            {showPasswords ? 'Ocultar senhas' : 'Mostrar senhas'}
          </LinkButton>
        </div>

        <div className='mt-3 flex flex-col gap-4'>
          <Input ref={currentRef} label='Senha atual' type={showPasswords ? 'text' : 'password'} autoComplete='current-password' placeholder='Sua senha atual' />
          <Input ref={newRef} label='Nova senha' type={showPasswords ? 'text' : 'password'} autoComplete='new-password' placeholder='Mínimo 8 caracteres' />
          <Input ref={confRef} label='Repita a nova senha' type={showPasswords ? 'text' : 'password'} autoComplete='new-password' placeholder='Repita a senha' />
        </div>

        {notice && <ErrorAlert className='mt-4'>{notice}</ErrorAlert>}

        <Button onClick={switchTo} disabled={saving} className='mt-5 w-full'>
          <LoadingLabel loading={saving} text='Salvando'>Alterar senha</LoadingLabel>
        </Button>
      </Surface>
    </>
  );
}
