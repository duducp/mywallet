'use client';

import { createContext, useContext } from 'react';

type Shell = {
  openChat: () => void;
  /** O assistente está aberto (drawer, tela cheia ou página). */
  assistantOpen: boolean;
  openAccounts: () => void;
  admin: boolean;
  name: string;
};

const Ctx = createContext<Shell>({
  openChat: () => {},
  assistantOpen: false,
  openAccounts: () => {},
  admin: false,
  name: '',
});

export const useShell = () => useContext(Ctx);
export const ShellProvider = Ctx.Provider;
