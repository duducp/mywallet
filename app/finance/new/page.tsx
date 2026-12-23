import { redirect } from 'next/navigation';

// Nova movimentação vive na aba Dinheiro de /nova; mantém a rota antiga.
export default async function NewEntryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const incoming = await searchParams;
  const params = new URLSearchParams();
  for (const [itemKey, value] of Object.entries(incoming)) {
    if (itemKey === 'aba' || value == null) continue;
    params.set(itemKey, Array.isArray(value) ? value[0] : value);
  }
  params.set('tab', 'money');
  redirect(`/new?${params.toString()}`);
}
