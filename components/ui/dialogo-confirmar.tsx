'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { RotuloCarregando } from '@/components/ui/spinner';

/**
 * Confirmação de uma ação (apagar, remover, sair): descrição, conteúdo
 * opcional (ex.: campo de senha) e Cancelar + ação. Enquanto a ação roda, o
 * diálogo não fecha e os botões ficam desabilitados.
 */
export function DialogoConfirmar({
  aberto, titulo, descricao, children, rotuloAcao, rotuloCarregando, variante = 'danger', carregando, onConfirmar, onFechar,
}: {
  aberto: boolean;
  titulo: string;
  descricao?: ReactNode;
  children?: ReactNode;
  rotuloAcao: string;
  /** Texto ao lado do Spinner (ex.: “Apagando”). */
  rotuloCarregando: string;
  variante?: 'danger' | 'primary';
  carregando: boolean;
  onConfirmar: () => void;
  onFechar: () => void;
}) {
  const fechar = () => { if (!carregando) onFechar(); };
  return (
    <Dialog aberto={aberto} onFechar={fechar} titulo={titulo}>
      {descricao ? <p className='mt-2 text-body-2-regular text-text-tertiary'>{descricao}</p> : null}
      {children}
      <div className='mt-5 flex gap-2'>
        <Button variant='secondary' className='flex-1' onClick={fechar} disabled={carregando}>Cancelar</Button>
        <Button variant={variante} className='flex-1' onClick={onConfirmar} disabled={carregando}>
          <RotuloCarregando carregando={carregando} texto={rotuloCarregando}>{rotuloAcao}</RotuloCarregando>
        </Button>
      </div>
    </Dialog>
  );
}
