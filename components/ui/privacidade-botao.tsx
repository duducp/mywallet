'use client';

import { EyeClosedLinear, EyeLinear } from 'solar-icon-set';
import { usePrivacidade } from '@/lib/privacidade';
import { IconeBotao } from '@/components/ui/icone-botao';

export function PrivacidadeBotao() {
  const { oculto, alternar } = usePrivacidade();

  return (
    <IconeBotao
      icone={oculto ? EyeClosedLinear : EyeLinear}
      rotulo='Ocultar valores'
      onClick={alternar}
      pressed={oculto}
    />
  );
}
