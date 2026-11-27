'use client';

import { EyeClosedLinear, EyeLinear } from 'solar-icon-set';
import { usePrivacidade } from '@/lib/privacidade';

export function PrivacidadeBotao() {
  const { oculto, alternar } = usePrivacidade();
  const rotulo = oculto ? 'Mostrar valores' : 'Ocultar valores';

  return (
    <button
      type='button'
      onClick={alternar}
      aria-label={rotulo}
      title={rotulo}
      aria-pressed={oculto}
      className='grid size-10 shrink-0 place-items-center rounded-full text-text-secondary transition-[background-color,color,transform] duration-150 hover:bg-background-tertiary-hover hover:text-text-primary active:scale-95 active:bg-background-tertiary-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
    >
      {oculto ? <EyeClosedLinear size={22} aria-hidden /> : <EyeLinear size={22} aria-hidden />}
    </button>
  );
}
