'use client';

import { useEffect, useState } from 'react';
import { CalendarLinear } from 'solar-icon-set';
import { fmtDate } from '@/lib/format';
import { cx } from '@/utils/cx';

// Data digitada no formato brasileiro (dd/mm/aaaa). O valor que sai daqui é sempre AAAA-MM-DD ou vazio.
const toText = (iso: string) => (iso && iso.length === 10 ? fmtDate(iso) : '');

function toISO(t: string): string | null {
  if (t.length !== 10) return null;
  const [d, m, a] = t.split('/');
  const day = Number(d);
  const month = Number(m);
  const year = Number(a);
  if (!day || !month || !year || year < 1900 || year > 2100) return null;
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return null;
  return `${a}-${m}-${d}`;
}

function mask(v: string): string {
  const n = v.split('').filter((c) => c >= '0' && c <= '9').join('').slice(0, 8);
  if (n.length <= 2) return n;
  if (n.length <= 4) return `${n.slice(0, 2)}/${n.slice(2)}`;
  return `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}`;
}

export default function DateField({ value, onChange, id, isInvalid = false, describedBy }: {
  value: string;
  onChange: (iso: string) => void;
  id?: string;
  /** Erro vindo do formulário; a data impossível já é marcada aqui. */
  isInvalid?: boolean;
  describedBy?: string;
}) {
  const [text, setTexto] = useState(toText(value));

  // se o valor mudar por fora (carregar, limpar), atualiza o texto
  useEffect(() => {
    if ((toISO(text) ?? '') !== value) setTexto(toText(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const invalid = isInvalid || (text.length === 10 && toISO(text) == null);

  return (
    <div className='relative'>
      <input
        className={cx('h-10 w-full rounded-xl border border-border-button-default bg-background-primary-default px-3 pr-11 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent transition placeholder:text-text-placeholder focus-visible:ring-border-focus-ring', invalid ? 'ring-border-error-default' : '')}
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        type='text'
        inputMode='numeric'
        autoComplete='off'
        placeholder='dd/mm/aaaa'
        maxLength={10}
        value={text}
        onChange={(e) => {
          const t = mask(e.target.value);
          setTexto(t);
          onChange(toISO(t) ?? '');
        }}
      />
      <span className='pointer-events-none absolute inset-y-0 right-0 grid w-11 place-items-center text-foreground-icon-tertiary'><CalendarLinear size={18} /></span>
      <input
        className='absolute inset-y-0 right-0 h-9 w-11 cursor-pointer border-0 p-0 opacity-0'
        type='date'
        value={value}
        tabIndex={-1}
        aria-label='Abrir calendário'
        onChange={(e) => {
          onChange(e.target.value);
          setTexto(toText(e.target.value));
        }}
      />
    </div>
  );
}
