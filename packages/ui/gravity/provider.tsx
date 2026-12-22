import './mantine.css';
import './fonts.css';
import './theme.css';
import './motion.css';
import './loading.css';

import { MantineProvider } from '@mantine/core';
import type { ReactNode } from 'react';

import { appTheme } from './app-theme';
import { cssVariablesResolver } from './theme';

export type GravityProviderProps = {
  /** The saved theme. Without one, Mantine follows the system's. */
  colorScheme: 'light' | 'dark' | null;
  children: ReactNode;
};

/**
 * Gravity's look: Mantine with the gravity repo's theme. The gravity app's `AppProvider` also keeps a
 * person's appearance settings, keyboard shortcuts and the CSP nonce; graffiti has none of those yet.
 */
export const GravityProvider = ({ colorScheme, children }: GravityProviderProps) => (
  <MantineProvider
    theme={appTheme}
    cssVariablesResolver={cssVariablesResolver}
    defaultColorScheme="auto"
    forceColorScheme={colorScheme ?? undefined}
  >
    {children}
  </MantineProvider>
);
