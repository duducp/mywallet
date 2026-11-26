'use client';

import { useParams } from 'next/navigation';
import FormLancamento from '@/components/FormLancamento';

export default function EditarLancamento() {
  const { id } = useParams<{ id: string }>();
  return <FormLancamento id={id} />;
}
