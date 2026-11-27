'use client';

import { Button } from '@/components/base/buttons/button';
import { useToast } from '@/components/ui/toast';

const formatado = (codigo: string) => (codigo.match(/.{1,4}/g) ?? [codigo]).join('-');

export function CodigosRecuperacao({ codigos, onConcluir, rotulo = 'Já salvei os códigos' }: {
  codigos: string[];
  onConcluir: () => void;
  rotulo?: string;
}) {
  const { mostrar } = useToast();

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigos.map(formatado).join('\n'));
      mostrar('Códigos copiados.', 'sucesso');
    } catch {
      mostrar('Não foi possível copiar. Anote os códigos antes de fechar.', 'erro');
    }
  }

  return (
    <div>
      <p className='mt-2 text-body-2-regular text-text-tertiary'>
        Estes {codigos.length} códigos aparecem só uma vez. Cada um serve uma vez para entrar sem o app autenticador.
      </p>

      <ul aria-label='Códigos de recuperação' className='mt-4 grid grid-cols-2 gap-2'>
        {codigos.map((codigo) => (
          <li
            key={codigo}
            className='select-all rounded-lg bg-background-tertiary-default px-2 py-1.5 text-center font-mono text-caption-1-regular text-text-secondary'
          >
            {formatado(codigo)}
          </li>
        ))}
      </ul>

      <Button variant='secondary' onClick={copiar} className='mt-4 w-full'>Copiar códigos</Button>
      <Button onClick={onConcluir} className='mt-2 w-full'>{rotulo}</Button>
    </div>
  );
}
