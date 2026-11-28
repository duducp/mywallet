import { BillListLinear, ChartSquareLinear, HomeLinear, UserCircleLinear, WalletLinear } from 'solar-icon-set';

export type ChaveNav = 'inicio' | 'carteira' | 'finance' | 'analises' | 'conta';

export const NAV: { href: string; rotulo: string; Icone: typeof WalletLinear; chave: ChaveNav }[] = [
  { href: '/', rotulo: 'Início', Icone: HomeLinear, chave: 'inicio' },
  { href: '/carteira', rotulo: 'Carteira', Icone: WalletLinear, chave: 'carteira' },
  { href: '/finance', rotulo: 'Finanças', Icone: BillListLinear, chave: 'finance' },
  { href: '/analise', rotulo: 'Análises', Icone: ChartSquareLinear, chave: 'analises' },
  { href: '/conta', rotulo: 'Conta', Icone: UserCircleLinear, chave: 'conta' },
];

// `aba` fica na assinatura para os consumidores que ainda passam o parâmetro;
// a aba de lançamentos agora vive em `/carteira?aba=lancamentos`.
export function navAtiva(chave: ChaveNav, pathname: string, _aba: string | null): boolean {
  if (chave === 'inicio') return pathname === '/';
  if (chave === 'carteira') {
    return pathname.startsWith('/carteira') || pathname.startsWith('/detalhes');
  }
  if (chave === 'finance') return pathname.startsWith('/finance');
  if (chave === 'analises') return pathname.startsWith('/analise');
  return pathname.startsWith('/conta');
}
