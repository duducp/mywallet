import { redirect } from 'next/navigation';

// Nova movimentação vive na aba Dinheiro de /nova; mantém a rota antiga.
export default async function NewEntryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const recebidos = await searchParams;
  const params = new URLSearchParams();
  for (const [chave, valor] of Object.entries(recebidos)) {
    if (chave === 'aba' || valor == null) continue;
    params.set(chave, Array.isArray(valor) ? valor[0] : valor);
  }
  params.set('aba', 'dinheiro');
  redirect(`/nova?${params.toString()}`);
}
