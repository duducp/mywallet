'use client';

import { useRouter } from 'next/navigation';
import Chat from '@/components/Chat';
import { useSessao } from '@/lib/useSessao';

export default function Assistente() {
  const router = useRouter();
  const pronto = useSessao();

  if (!pronto) return null;
  return <Chat pagina onFechar={() => router.push('/')} />;
}
