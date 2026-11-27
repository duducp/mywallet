import { redirect } from 'next/navigation';

export default function AdicionarConta() {
  redirect('/contas?adicionar=1');
}
