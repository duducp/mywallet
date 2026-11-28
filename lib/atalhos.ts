type GrupoAtalho = 'Navegação' | 'Ações' | 'Ajuda';

type Atalho = {
  id: string;
  teclas: string[];
  descricao: string;
  grupo: GrupoAtalho;
};

// Registro único: o mesmo array alimenta o handler e o modal de ajuda.
export const ATALHOS: Atalho[] = [
  { id: 'inicio', teclas: ['g', 'i'], descricao: 'Ir para o início', grupo: 'Navegação' },
  { id: 'carteira', teclas: ['g', 'c'], descricao: 'Ir para a carteira', grupo: 'Navegação' },
  { id: 'lancamentos', teclas: ['g', 'l'], descricao: 'Ir para os lançamentos', grupo: 'Navegação' },
  { id: 'finance', teclas: ['g', 'f'], descricao: 'Ir para as finanças', grupo: 'Navegação' },
  { id: 'analises', teclas: ['g', 'a'], descricao: 'Ir para as análises', grupo: 'Navegação' },
  { id: 'conta', teclas: ['g', 'p'], descricao: 'Ir para a minha conta', grupo: 'Navegação' },
  { id: 'novo', teclas: ['n'], descricao: 'Novo lançamento', grupo: 'Ações' },
  { id: 'assistente', teclas: ['a'], descricao: 'Abrir o assistente', grupo: 'Ações' },
  { id: 'tema', teclas: ['t'], descricao: 'Alternar tema claro/escuro', grupo: 'Ações' },
  { id: 'valores', teclas: ['v'], descricao: 'Mostrar ou ocultar valores', grupo: 'Ações' },
  { id: 'ajuda', teclas: ['?'], descricao: 'Abrir esta lista de atalhos', grupo: 'Ajuda' },
];

export const GRUPOS_ATALHOS: GrupoAtalho[] = ['Navegação', 'Ações', 'Ajuda'];

export function ehCampoDeTexto(alvo: EventTarget | null): boolean {
  const el = alvo as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
}
