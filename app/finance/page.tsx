import { redirect } from 'next/navigation';

// Finanças agora vive na aba Dinheiro da Carteira. Mantém o redirect para
// links antigos e para o retorno dos formulários de movimentação.
export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month } = await searchParams;
  redirect(
    month
      ? `/carteira?aba=dinheiro&month=${encodeURIComponent(month)}`
      : '/carteira?aba=dinheiro',
  );
}
