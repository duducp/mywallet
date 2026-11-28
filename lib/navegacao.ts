import { ChartSquareLinear, ListCheckLinear, UserCircleLinear, WalletLinear } from 'solar-icon-set';

export type ChaveNav = 'carteira' | 'lancamentos' | 'analises' | 'conta';

export const NAV: { href: string; rotulo: string; Icone: typeof WalletLinear; chave: ChaveNav }[] = [
  { href: '/', rotulo: 'Carteira', Icone: WalletLinear, chave: 'carteira' },
  { href: '/?aba=lancamentos', rotulo: 'Lançamentos', Icone: ListCheckLinear, chave: 'lancamentos' },
  { href: '/analise', rotulo: 'Análises', Icone: ChartSquareLinear, chave: 'analises' },
  { href: '/conta', rotulo: 'Conta', Icone: UserCircleLinear, chave: 'conta' },
];

export function navAtiva(chave: ChaveNav, pathname: string, aba: string | null): boolean {
  const naCarteira = pathname === '/';
  const abaAtual = aba === 'lancamentos' ? 'lancamentos' : 'posicoes';
  if (chave === 'carteira') return naCarteira && abaAtual !== 'lancamentos';
  if (chave === 'lancamentos') return naCarteira && abaAtual === 'lancamentos';
  if (chave === 'analises') return pathname.startsWith('/analise');
  return pathname.startsWith('/conta');
}
