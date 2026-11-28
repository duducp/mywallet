'use client';

import Carteira from '@/components/Carteira';
import { useSessao } from '@/lib/useSessao';

export default function CarteiraPage() {
  const pronto = useSessao();
  if (!pronto) return null;
  return <Carteira />;
}
