import type { ShellShared } from "@graffiti/shared/shell/pageData.ts";
import { createContext, useContext } from "react";

import type { AppConfig, DefinedApp } from "./defineApp.ts";

/** What `ShellProviders` was given, for the shell's parts that draw from it, like the banner. */
export interface ShellPage {
  app: DefinedApp<AppConfig>;
  shared: ShellShared | null | undefined;
  signedIn: boolean;
}

export const ShellPageContext = createContext<ShellPage | null>(null);

/** What `ShellProviders` was given, or null outside it (a test, a sketch). */
export function useShellPage(): ShellPage | null {
  return useContext(ShellPageContext);
}
