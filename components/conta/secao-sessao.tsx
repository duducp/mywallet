'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Logout3Linear } from 'solar-icon-set';
import { sairDaConta, useContas } from '@/lib/contas';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { Dialog } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';

export function SecaoSessao() {
  const router = useRouter();
  const { contas, ativa } = useContas();
  const [saindo, setSaindo] = useState(false);
  const [saindoTudo, setSaindoTudo] = useState(false);
  const [sairTudoAberto, setSairTudoAberto] = useState(false);

  async function sair() {
    if (saindo) return;
    setSaindo(true);
    const destino = await sairDaConta(contas, ativa);
    router.replace(destino);
  }

  async function sairDeTodos() {
    if (saindoTudo) return;
    setSaindoTudo(true);
    const destino = await sairDaConta(contas, ativa, { todos: true });
    router.replace(destino);
  }

  return (
    <>
      <Surface className='p-6'>
        <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <p className='text-body-medium text-text-primary'>Este aparelho</p>
            <p className='mt-0.5 text-body-2-regular text-text-tertiary'>Encerrar a conta neste navegador.</p>
          </div>
          <Button variant='secondary' leadingIcon={Logout3Linear} onClick={sair} disabled={saindo}>
            {saindo ? <><Spinner className='me-1.5' /> Saindo…</> : 'Sair'}
          </Button>
        </div>

        <div className='mt-4 flex flex-col gap-4 border-t border-separator-border pt-4 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <p className='text-body-medium text-text-primary'>Todos os aparelhos</p>
            <p className='mt-0.5 text-body-2-regular text-text-tertiary'>Encerra a sessão em todos os lugares, inclusive aqui.</p>
          </div>
          <Button variant='secondary' leadingIcon={Logout3Linear} onClick={() => setSairTudoAberto(true)} disabled={saindoTudo}>
            Sair de todos
          </Button>
        </div>
      </Surface>

      <Dialog
        aberto={sairTudoAberto}
        onFechar={() => { if (!saindoTudo) setSairTudoAberto(false); }}
        titulo='Sair de todos os aparelhos?'
      >
        <p className='mt-2 text-body-2-regular text-text-tertiary'>
          Você vai precisar entrar de novo em todos os aparelhos, inclusive neste.
        </p>
        <div className='mt-5 flex gap-2'>
          <Button variant='secondary' className='flex-1' onClick={() => setSairTudoAberto(false)} disabled={saindoTudo}>
            Cancelar
          </Button>
          <Button variant='danger' className='flex-1' onClick={sairDeTodos} disabled={saindoTudo}>
            {saindoTudo ? <><Spinner className='me-1.5' /> Saindo…</> : 'Sair de todos'}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
