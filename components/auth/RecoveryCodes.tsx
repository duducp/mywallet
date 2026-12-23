'use client';

import { Button } from '@/components/base/buttons/button';
import { useToast } from '@/components/ui/toast';

const formatted = (code: string) => (code.match(/.{1,4}/g) ?? [code]).join('-');

export function RecoveryCodes({ codes, onDone, label = 'Já salvei os códigos' }: {
  codes: string[];
  onDone: () => void;
  label?: string;
}) {
  const { show } = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.map(formatted).join('\n'));
      show('Códigos copiados.', 'sucesso');
    } catch {
      show('Não foi possível copiar. Anote os códigos antes de fechar.', 'erro');
    }
  }

  return (
    <div>
      <p className='mt-2 text-body-2-regular text-text-tertiary'>
        Estes {codes.length} códigos aparecem só uma vez. Cada um serve uma vez para entrar sem o app autenticador.
      </p>

      <ul aria-label='Códigos de recuperação' className='mt-4 grid grid-cols-2 gap-2'>
        {codes.map((code) => (
          <li
            key={code}
            className='select-all rounded-lg bg-background-tertiary-default px-2 py-1.5 text-center font-mono text-caption-1-regular text-text-secondary'
          >
            {formatted(code)}
          </li>
        ))}
      </ul>

      <Button variant='secondary' onClick={copy} className='mt-4 w-full'>Copiar códigos</Button>
      <Button onClick={onDone} className='mt-2 w-full'>{label}</Button>
    </div>
  );
}
