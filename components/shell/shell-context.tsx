'use client';

import { createContext, useContext } from 'react';

type Shell = {
  abrirChat: () => void;
  /** O assistente está aberto (drawer, tela cheia ou página). */
  assistenteAberto: boolean;
  abrirContas: () => void;
  admin: boolean;
  nome: string;
};

const Ctx = createContext<Shell>({
  abrirChat: () => {},
  assistenteAberto: false,
  abrirContas: () => {},
  admin: false,
  nome: '',
});

export const useShell = () => useContext(Ctx);
export const ShellProvider = Ctx.Provider;
