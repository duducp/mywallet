'use client';

import { useEffect, useState } from 'react';
import { CalendarLinear } from 'solar-icon-set';
import { fmtData } from '@/lib/formato';
import { cx } from '@/utils/cx';

// Data digitada no formato brasileiro (dd/mm/aaaa). O valor que sai daqui é sempre AAAA-MM-DD ou vazio.
const paraTexto = (iso: string) => (iso && iso.length === 10 ? fmtData(iso) : '');

function paraISO(t: string): string | null {
  if (t.length !== 10) return null;
  const [d, m, a] = t.split('/');
  const dia = Number(d);
  const mes = Number(m);
  const ano = Number(a);
  if (!dia || !mes || !ano || ano < 1900 || ano > 2100) return null;
  const dt = new Date(ano, mes - 1, dia);
  if (dt.getFullYear() !== ano || dt.getMonth() !== mes - 1 || dt.getDate() !== dia) return null;
  return `${a}-${m}-${d}`;
}

function mascara(v: string): string {
  const n = v.split('').filter((c) => c >= '0' && c <= '9').join('').slice(0, 8);
  if (n.length <= 2) return n;
  if (n.length <= 4) return `${n.slice(0, 2)}/${n.slice(2)}`;
  return `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}`;
}

export default function CampoData({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const [texto, setTexto] = useState(paraTexto(value));

  // se o valor mudar por fora (carregar, limpar), atualiza o texto
  useEffect(() => {
    if ((paraISO(texto) ?? '') !== value) setTexto(paraTexto(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const invalido = texto.length === 10 && paraISO(texto) == null;

  return (
    <div className='relative'>
      <input
        className={cx('h-10 w-full rounded-xl border border-border-button-default bg-background-primary-default px-3 pr-11 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent transition placeholder:text-text-placeholder focus-visible:ring-border-focus-ring', invalido ? 'ring-border-error-default' : '')}
        type='text'
        inputMode='numeric'
        autoComplete='off'
        placeholder='dd/mm/aaaa'
        maxLength={10}
        value={texto}
        onChange={(e) => {
          const t = mascara(e.target.value);
          setTexto(t);
          onChange(paraISO(t) ?? '');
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
          setTexto(paraTexto(e.target.value));
        }}
      />
    </div>
  );
}
