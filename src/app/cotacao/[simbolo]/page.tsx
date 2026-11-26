'use client';

import { useParams } from 'next/navigation';
import FormCotacao from '@/components/FormCotacao';

export default function AtualizarCotacao() {
  const { simbolo } = useParams<{ simbolo: string }>();
  return <FormCotacao simbolo={simbolo} />;
}
