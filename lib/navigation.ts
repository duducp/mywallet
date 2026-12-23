import { ChartSquareLinear, HomeLinear, UserCircleLinear, WalletLinear } from 'solar-icon-set';

export type NavKey = 'inicio' | 'carteira' | 'analises' | 'conta';

export const NAV: { href: string; label: string; IconComponent: typeof WalletLinear; itemKey: NavKey }[] = [
  { href: '/', label: 'Início', IconComponent: HomeLinear, itemKey: 'inicio' },
  { href: '/wallet', label: 'Carteira', IconComponent: WalletLinear, itemKey: 'carteira' },
  { href: '/analysis', label: 'Análises', IconComponent: ChartSquareLinear, itemKey: 'analises' },
  { href: '/account', label: 'Conta', IconComponent: UserCircleLinear, itemKey: 'conta' },
];

// `aba` fica na assinatura para os consumidores que ainda passam o parâmetro;
// as seções de cripto e dinheiro vivem em `/wallet` e `/wallet?tab=money`.
export function isNavActive(itemKey: NavKey, pathname: string, _tab: string | null): boolean {
  if (itemKey === 'inicio') return pathname === '/';
  if (itemKey === 'carteira') {
    return pathname.startsWith('/wallet') || pathname.startsWith('/details') || pathname.startsWith('/finance');
  }
  if (itemKey === 'analises') return pathname.startsWith('/analysis');
  return pathname.startsWith('/account');
}
