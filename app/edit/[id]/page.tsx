'use client';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { returnDestination } from '@/lib/return-to';
import { useExitGuard } from '@/components/ui/use-exit-guard';
import TransactionForm from '@/components/wallet/TransactionForm';

export default function EditTransaction() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const from = useSearchParams().get('from');
  const { setDirty, requestExit, dialog } = useExitGuard('Descartar alterações?');
  return (
    <>
      <TransactionForm
        id={id}
        onDirtyChange={setDirty}
        onExit={() => requestExit(() => router.push(returnDestination(from)))}
      />
      {dialog}
    </>
  );
}
