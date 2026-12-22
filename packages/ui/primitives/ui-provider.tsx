import "../gravity/mantine.css";
import "../gravity/fonts.css";
import "../gravity/theme.css";
import "../gravity/motion.css";
import "../gravity/loading.css";

import { MantineProvider } from "@mantine/core";
import type { ReactNode } from "react";

import { appTheme } from "../gravity/app-theme";
import { cssVariablesResolver } from "../gravity/theme";

export type UiProviderProps = {
  /** The saved theme. Without one, Mantine follows the system's. */
  colorScheme: "light" | "dark" | null;
  /** This response's CSP nonce, for the `<style>` Mantine writes its CSS variables into. */
  nonce: string | undefined;
  children: ReactNode;
};

/**
 * Gravity's `GravityProvider` with the CSP nonce, which `packages/ui/gravity` (kept identical to gravity) has
 * no prop for. Mantine reads the nonce only from `MantineProvider`, so this can't wrap `GravityProvider`.
 */
export const UiProvider = ({ colorScheme, nonce, children }: UiProviderProps) => (
  <MantineProvider
    theme={appTheme}
    cssVariablesResolver={cssVariablesResolver}
    defaultColorScheme="auto"
    forceColorScheme={colorScheme ?? undefined}
    getStyleNonce={nonce ? () => nonce : undefined}
  >
    {children}
  </MantineProvider>
);
