"use client";

import { createContext, useContext } from "react";

export interface ConsoleContextValue {
  selectedMenuIndex: number;
  selectedPortfolioIndex: number;
  executeCommand: (cmd: string) => void;
}

const DEFAULT_CONTEXT: ConsoleContextValue = {
  selectedMenuIndex: 0,
  selectedPortfolioIndex: 0,
  executeCommand: () => {},
};

export const ConsoleContext = createContext<ConsoleContextValue>(DEFAULT_CONTEXT);

export function useConsoleContext(): ConsoleContextValue {
  return useContext(ConsoleContext);
}
