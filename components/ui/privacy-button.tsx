'use client';

import { EyeClosedLinear, EyeLinear } from 'solar-icon-set';
import { usePrivacy } from '@/lib/privacy';
import { IconButton } from '@/components/ui/icon-button';

export function PrivacyButton() {
  const { hidden, toggle } = usePrivacy();

  return (
    <IconButton
      icon={hidden ? EyeClosedLinear : EyeLinear}
      label={hidden ? 'Mostrar valores' : 'Ocultar valores'}
      onClick={toggle}
    />
  );
}
