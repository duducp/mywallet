'use client';

import { useRouter } from 'next/navigation';
import Chat from '@/components/chat/Chat';
import { useSession } from '@/lib/useSession';

export default function Assistant() {
  const router = useRouter();

  // Só guarda a sessão; o `Chat` já desenha o cabeçalho e o esqueleto enquanto
  // resolve, em vez de a página ficar em branco no primeiro paint.
  useSession();

  return <Chat fullPage onClose={() => router.push('/')} />;
}
