import { ChartSquareLinear, HomeLinear, UserCircleLinear, WalletLinear } from 'solar-icon-set';

export type ChaveNav = 'inicio' | 'carteira' | 'analises' | 'conta';

export const NAV: { href: string; rotulo: string; Icone: typeof WalletLinear; chave: ChaveNav }[] = [
  { href: '/', rotulo: 'Início', Icone: HomeLinear, chave: 'inicio' },
  { href: '/carteira', rotulo: 'Carteira', Icone: WalletLinear, chave: 'carteira' },
  { href: '/analise', rotulo: 'Análises', Icone: ChartSquareLinear, chave: 'analises' },
  { href: '/conta', rotulo: 'Conta', Icone: UserCircleLinear, chave: 'conta' },
];

// `aba` fica na assinatura para os consumidores que ainda passam o parâmetro;
// as seções de cripto e dinheiro vivem em `/carteira` e `/carteira?aba=dinheiro`.
export function navAtiva(chave: ChaveNav, pathname: string, _aba: string | null): boolean {
  if (chave === 'inicio') return pathname === '/';
  if (chave === 'carteira') {
    return pathname.startsWith('/carteira') || pathname.startsWith('/detalhes') || pathname.startsWith('/finance');
  }
  if (chave === 'analises') return pathname.startsWith('/analise');
  return pathname.startsWith('/conta');
}
