'use client';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { returnDestination } from '@/lib/return-to';
import { useExitGuard } from '@/components/ui/use-exit-guard';
import EntryForm from '@/components/finance/EntryForm';

export default function EditEntryPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const from = useSearchParams().get('from');
  const { setDirty, requestExit, dialog } = useExitGuard('Descartar alterações?');
  return (
    <>
      <EntryForm
        id={id}
        onDirtyChange={setDirty}
        onExit={() => requestExit(() => router.push(returnDestination(from, '/wallet?tab=money')))}
      />
      {dialog}
    </>
  );
}
