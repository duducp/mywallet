'use client';

import { createContext, useContext } from 'react';

type Shell = {
  abrirChat: () => void;
  abrirContas: () => void;
};

const Ctx = createContext<Shell>({
  abrirChat: () => {},
  abrirContas: () => {},
});

export const useShell = () => useContext(Ctx);
export const ShellProvider = Ctx.Provider;
