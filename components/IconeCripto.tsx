'use client';

import { useEffect, useState } from 'react';

// Ícone do ativo. Tenta duas fontes públicas de ícones e, se nenhuma tiver a moeda, mostra a sigla.
export default function IconeCripto({ simbolo, tamanho = 30 }: { simbolo: string; tamanho?: number }) {
  const s = simbolo.toLowerCase().replace(/[^a-z0-9]/g, '');
  const fontes = [
    `https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@master/128/color/${s}.png`,
    `https://assets.coincap.io/assets/icons/${s}@2x.png`,
  ];
  const [i, setI] = useState(0);
  useEffect(() => { setI(0); }, [simbolo]);

  if (!s || i >= fontes.length) {
    return (
      <div
        className='grid place-items-center rounded-full border border-border-button-default bg-background-tertiary-default text-[10px] font-bold text-text-primary'
        style={{ width: tamanho, height: tamanho }}
      >
        {simbolo.slice(0, 3)}
      </div>
    );
  }
  return (
    <img
      className='shrink-0 rounded-full border border-border-button-default bg-background-tertiary-default object-cover'
      src={fontes[i]}
      alt={simbolo}
      width={tamanho}
      height={tamanho}
      loading='lazy'
      onError={() => setI((n) => n + 1)}
    />
  );
}
