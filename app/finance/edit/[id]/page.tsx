'use client';

import { useParams } from 'next/navigation';
import EntryForm from '@/components/finance/EntryForm';

export default function EditEntryPage() {
  const params = useParams<{ id: string }>();
  return <EntryForm id={params.id} />;
}
