type ShortcutGroup = 'Navegação' | 'Ações' | 'Ajuda';

type Shortcut = {
  id: string;
  keys: string[];
  description: string;
  group: ShortcutGroup;
};

// Registro único: o mesmo array alimenta o handler e o modal de ajuda.
export const SHORTCUTS: Shortcut[] = [
  { id: 'inicio', keys: ['g', 'i'], description: 'Ir para o início', group: 'Navegação' },
  { id: 'carteira', keys: ['g', 'c'], description: 'Ir para a carteira', group: 'Navegação' },
  { id: 'finance', keys: ['g', 'f'], description: 'Ir para o dinheiro', group: 'Navegação' },
  { id: 'analises', keys: ['g', 'a'], description: 'Ir para as análises', group: 'Navegação' },
  { id: 'conta', keys: ['g', 'p'], description: 'Ir para a minha conta', group: 'Navegação' },
  { id: 'novo', keys: ['n'], description: 'Novo lançamento', group: 'Ações' },
  { id: 'assistente', keys: ['a'], description: 'Abrir o assistente', group: 'Ações' },
  { id: 'tema', keys: ['t'], description: 'Alternar tema claro/escuro', group: 'Ações' },
  { id: 'valores', keys: ['v'], description: 'Mostrar ou ocultar valores', group: 'Ações' },
  { id: 'ajuda', keys: ['?'], description: 'Abrir esta lista de atalhos', group: 'Ajuda' },
];

export const SHORTCUT_GROUPS: ShortcutGroup[] = ['Navegação', 'Ações', 'Ajuda'];

export function isTextField(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
}
