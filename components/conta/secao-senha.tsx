'use client';

import { useRef, useState } from 'react';
import { criarClienteVerificacao, supabase } from '@/lib/supabase';
import { useContas } from '@/lib/contas';
import { Button } from '@/components/base/buttons/button';
import { LinkButton } from '@/components/base/buttons/link-button';
import { Input } from '@/components/base/input/input';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { SegurancaTotp } from '@/components/auth/SegurancaTotp';
import { SegurancaPasskeys } from '@/components/auth/SegurancaPasskeys';

export function SecaoSenha() {
  const { mostrar } = useToast();
  const { contas, ativa } = useContas();
  const email = contas.find((c) => c.uid === ativa)?.email ?? '';
  const atualRef = useRef<HTMLInputElement>(null);
  const novaRef = useRef<HTMLInputElement>(null);
  const confRef = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [mostrarSenhas, setMostrarSenhas] = useState(false);

  async function trocar() {
    setAviso('');
    const atual = atualRef.current?.value ?? '';
    const nova = novaRef.current?.value ?? '';
    const conf = confRef.current?.value ?? '';
    if (!atual || !nova || !conf) { setAviso('Preencha os três campos.'); return; }
    if (nova.length < 8) { setAviso('A nova senha precisa ter pelo menos 8 caracteres.'); return; }
    if (nova !== conf) { setAviso('A confirmação não confere com a nova senha.'); return; }
    if (nova === atual) { setAviso('A nova senha precisa ser diferente da atual.'); return; }
    if (!email) { setAviso('Não consegui identificar sua conta. Entre de novo.'); return; }

    setSalvando(true);
    // Confere a senha num cliente descartável: `signInWithPassword` no cliente
    // principal substituiria a sessão AAL2 por uma AAL1 e abriria a tela de 2FA.
    const verificador = criarClienteVerificacao();
    let senhaConfere = false;
    try {
      const { error: eAtual } = await verificador.auth.signInWithPassword({ email, password: atual });
      senhaConfere = !eAtual;
    } finally {
      // Revoga a sessão criada só para a conferência; a sessão atual não muda.
      await verificador.auth.signOut();
    }
    if (!senhaConfere) { setAviso('Senha atual incorreta.'); setSalvando(false); return; }

    const { error } = await supabase.auth.updateUser({ password: nova });
    if (error) { setAviso('Não foi possível alterar: ' + error.message); setSalvando(false); return; }

    // desconecta os outros aparelhos, mantendo este
    await supabase.auth.signOut({ scope: 'others' });
    [atualRef, novaRef, confRef].forEach((r) => { if (r.current) r.current.value = ''; });
    mostrar('Senha alterada. Os outros aparelhos conectados foram desconectados.', 'sucesso');
    setSalvando(false);
  }

  return (
    <>
      <SegurancaTotp />
      <SegurancaPasskeys className='mt-4' />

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
            {mostrarSenhas ? 'Ocultar senhas' : 'Mostrar senhas'}
          </LinkButton>
        </div>

        <div className='mt-3 flex flex-col gap-4'>
          <Input ref={atualRef} label='Senha atual' type={mostrarSenhas ? 'text' : 'password'} autoComplete='current-password' placeholder='Sua senha atual' />
          <Input ref={novaRef} label='Nova senha' type={mostrarSenhas ? 'text' : 'password'} autoComplete='new-password' placeholder='Mínimo 8 caracteres' />
          <Input ref={confRef} label='Repita a nova senha' type={mostrarSenhas ? 'text' : 'password'} autoComplete='new-password' placeholder='Repita a senha' />
        </div>

        {aviso && <div role='alert' className='mt-4 rounded-xl border border-border-error-default/40 bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>{aviso}</div>}

        <Button onClick={trocar} disabled={salvando} className='mt-5 w-full'>
          {salvando ? <><Spinner className='me-1.5' /> Salvando</> : 'Alterar senha'}
        </Button>
      </Surface>
    </>
  );
}
