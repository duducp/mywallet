'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Logout3Linear } from 'solar-icon-set';
import { supabase } from '@/lib/supabase';
import { limparCache } from '@/lib/cache';
import { useSessao } from '@/lib/useSessao';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { TemaControl } from '@/components/ui/tema-control';
import { useToast } from '@/components/ui/toast';

export default function Conta() {
  const router = useRouter();
  const pronto = useSessao();
  const { mostrar } = useToast();
  const atualRef = useRef<HTMLInputElement>(null);
  const novaRef = useRef<HTMLInputElement>(null);
  const confRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    if (!pronto) return;
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ''));
  }, [pronto]);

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
    // confere a senha atual antes de trocar
    const { error: eAtual } = await supabase.auth.signInWithPassword({ email, password: atual });
    if (eAtual) { setAviso('Senha atual incorreta.'); setSalvando(false); return; }

    const { error } = await supabase.auth.updateUser({ password: nova });
    if (error) { setAviso('Não foi possível alterar: ' + error.message); setSalvando(false); return; }

    // desconecta os outros aparelhos, mantendo este
    await supabase.auth.signOut({ scope: 'others' });
    [atualRef, novaRef, confRef].forEach((r) => { if (r.current) r.current.value = ''; });
    mostrar('Senha alterada. Os outros aparelhos conectados foram desconectados.', 'sucesso');
    setSalvando(false);
  }

  async function sair() {
    if (saindo) return;
    setSaindo(true);
    limparCache();
    await supabase.auth.signOut();
    router.replace('/');
  }

  if (!pronto) return null;

  return (
    <div className='mx-auto w-full max-w-[560px] pb-4'>
      <PageHeader titulo='Minha conta' subtitulo={email || undefined} voltar onVoltar={() => router.push('/')} />

      <Surface className='p-6'>
        <h2 className='text-title-3-semibold text-text-primary'>Trocar senha</h2>
        <p className='mt-1 text-body-2-regular text-text-tertiary'>Os outros aparelhos conectados serão desconectados.</p>

        <div className='mt-5 flex flex-col gap-4'>
          <Input ref={atualRef} label='Senha atual' type='password' autoComplete='current-password' placeholder='Sua senha atual' />
          <Input ref={novaRef} label='Nova senha' type='password' autoComplete='new-password' placeholder='Mínimo 8 caracteres' />
          <Input ref={confRef} label='Repita a nova senha' type='password' autoComplete='new-password' placeholder='Repita a senha' />
        </div>

        {aviso && <div role='alert' className='mt-4 rounded-lg bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>{aviso}</div>}

        <Button onClick={trocar} disabled={salvando} className='mt-5 w-full'>
          {salvando ? <><Spinner className='me-1.5' /> Salvando</> : 'Alterar senha'}
        </Button>
      </Surface>

      <Surface className='mt-4 p-4'>
        <p className='text-body-medium text-text-primary'>Aparência</p>
        <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>Claro, escuro ou seguir o sistema.</p>
        <TemaControl className='mt-3' expandir />
      </Surface>

      <Surface className='mt-4 flex items-center justify-between gap-3 p-4'>
        <div>
          <p className='text-body-medium text-text-primary'>Sessão</p>
          <p className='text-body-2-regular text-text-tertiary'>Encerrar a conta neste aparelho.</p>
        </div>
        <Button variant='secondary' leadingIcon={Logout3Linear} onClick={sair} disabled={saindo}>
          {saindo ? <><Spinner className='me-1.5' /> Saindo…</> : 'Sair'}
        </Button>
      </Surface>
    </div>
  );
}
