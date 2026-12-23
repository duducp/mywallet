'use client';

import { useParams } from 'next/navigation';
import TransactionForm from '@/components/wallet/TransactionForm';

export default function EditTransaction() {
  const { id } = useParams<{ id: string }>();
  return <TransactionForm id={id} />;
}
