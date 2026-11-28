'use client';

import { createContext, useContext } from 'react';

type Shell = {
  abrirChat: () => void;
  abrirContas: () => void;
  admin: boolean;
  nome: string;
};

const Ctx = createContext<Shell>({
  abrirChat: () => {},
  abrirContas: () => {},
  admin: false,
  nome: '',
});

export const useShell = () => useContext(Ctx);
export const ShellProvider = Ctx.Provider;
