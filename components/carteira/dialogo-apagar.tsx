'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { fmtData } from '@/lib/util';
import { rotuloTipo } from '@/lib/lancamento';
import type { Lancamento } from '@/lib/supabase';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Dialog } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

/** Confirma com a senha antes de apagar um lançamento. */
export function DialogoApagarLancamento({ lancamento, onFechar, onApagado }: {
  lancamento: Lancamento | null;
  onFechar: () => void;
  onApagado: () => void;
}) {
  const { mostrar } = useToast();
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [apagando, setApagando] = useState(false);

  // Cada abertura começa com o formulário limpo.
  useEffect(() => {
    setSenha('');
    setErro('');
  }, [lancamento]);

  async function confirmar() {
    if (!lancamento || apagando) return;
    setErro('');
    if (!senha) { setErro('Digite sua senha.'); return; }
    setApagando(true);
    const { data: u } = await supabase.auth.getUser();
    const email = u.user?.email;
    if (!email) { setErro('Sessão inválida.'); setApagando(false); return; }
    const { error: eSenha } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (eSenha) { setErro('Senha incorreta.'); setApagando(false); return; }
    const { error } = await supabase.from('lancamentos').delete().eq('id', lancamento.id);
    setApagando(false);
    if (error) { setErro(error.message); return; }
    mostrar('Lançamento apagado.', 'sucesso');
    onApagado();
  }

  return (
    <Dialog aberto={!!lancamento} onFechar={onFechar} titulo={`Apagar lançamento #${lancamento?.numero ?? '-'}?`}>
      <p className='mt-2 text-body-2-regular text-text-tertiary'>
        {lancamento ? `${rotuloTipo(lancamento.tipo)} de ${lancamento.simbolo} em ${fmtData(lancamento.data)}. Digite sua senha para confirmar.` : ''}
      </p>
      <div className='mt-4'>
        <Input
          label='Sua senha'
          type='password'
          autoComplete='current-password'
          value={senha}
          onChange={setSenha}
          errorMessage={erro || undefined}
          isInvalid={!!erro}
          placeholder='Sua senha'
          autoFocus
        />
      </div>
      <div className='mt-5 flex gap-2'>
        <Button variant='secondary' className='flex-1' onClick={onFechar}>Cancelar</Button>
        <Button variant='danger' className='flex-1' onClick={confirmar} disabled={apagando}>
          {apagando ? <><Spinner className='me-1.5' /> Apagando</> : 'Apagar'}
        </Button>
      </div>
    </Dialog>
  );
}
