'use client';

import { useRouter } from 'next/navigation';
import Chat from '@/components/chat/Chat';
import { useSessao } from '@/lib/useSessao';

export default function Assistente() {
  const router = useRouter();

  // Só guarda a sessão; o `Chat` já desenha o cabeçalho e o esqueleto enquanto
  // resolve, em vez de a página ficar em branco no primeiro paint.
  useSessao();

  return <Chat pagina onFechar={() => router.push('/')} />;
}
