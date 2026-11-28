'use client';

import Finance from '@/components/Finance';
import { useSessao } from '@/lib/useSessao';

export default function FinancePage() {
  const pronto = useSessao();
  if (!pronto) return null;
  return <Finance />;
}
