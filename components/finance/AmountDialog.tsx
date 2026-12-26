'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { onlyNumbers, parseMoney, toFieldValue } from '@/lib/util';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Dialog } from '@/components/ui/dialog';
import { LoadingLabel } from '@/components/ui/spinner';

/** Define um valor em reais (limite, repetição), com a opção de remover. */
export function AmountDialog({ isOpen, title, description, label, initial, removeLabel, onSave, onRemove, onClose }: {
  isOpen: boolean;
  title: string;
  description: ReactNode;
  label: string;
  initial: number | null;
  removeLabel: string;
  /** Rejeita para mostrar o erro no campo; quem chama fecha ao concluir. */
  onSave: (amount: number) => Promise<void>;
  /** Ausente quando ainda não há o que remover. */
  onRemove?: () => Promise<void>;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setText(initial ? toFieldValue(initial) : '');
    setError('');
  }, [isOpen, initial]);

  async function run(kind: 'save' | 'remove', action: () => Promise<void>) {
    if (busy) return;
    setBusy(kind);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function save() {
    const amount = Number((parseMoney(text) ?? 0).toFixed(2));
    if (!(amount > 0)) { setError('Informe um valor maior que zero.'); return; }
    void run('save', () => onSave(amount));
  }

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={title}>
      <p className='mt-1 text-body-2-regular text-text-secondary'>{description}</p>
      <form className='mt-4' onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Input
          label={label}
          value={text}
          onChange={(next) => { setText(onlyNumbers(next)); setError(''); }}
          inputMode='decimal'
          autoComplete='off'
          autoFocus
          placeholder='0,00'
          isInvalid={!!error}
          errorMessage={error || undefined}
        />
        <div className='mt-5 flex gap-2'>
          {onRemove ? (
            <Button type='button' variant='secondary' className='flex-1' disabled={!!busy} onClick={() => void run('remove', onRemove)}>
              <LoadingLabel loading={busy === 'remove'} text='Removendo'>{removeLabel}</LoadingLabel>
            </Button>
          ) : (
            <Button type='button' variant='secondary' className='flex-1' disabled={!!busy} onClick={onClose}>Cancelar</Button>
          )}
          <Button type='submit' className='flex-1' disabled={!!busy}>
            <LoadingLabel loading={busy === 'save'} text='Salvando'>Salvar</LoadingLabel>
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
