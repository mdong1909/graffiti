import '../app/app.css';

import { Toaster } from '@graffiti/ui/primitives/toaster';
import { TooltipProvider } from '@graffiti/ui/primitives/tooltip';
import { useShared } from '@void/react';
import type { ReactNode } from 'react';
import { ThemeProvider } from 'remix-themes';
import { UserPreferencesProvider } from '../src/client/user-preferences-provider';

export default function Layout({ children }: { children: ReactNode }) {
  const { theme, disableAnimations, userPreferences } = useShared();

  return (
    <ThemeProvider specifiedTheme={theme} themeAction="/api/theme">
      {disableAnimations && (
        <style>{`*, *::before, *::after { animation: none !important; transition-duration: 0.001s !important; transition-delay: 0s !important; }`}</style>
      )}

      <UserPreferencesProvider initialPreferences={userPreferences}>
        <TooltipProvider>
          {children}

          <Toaster />
        </TooltipProvider>
      </UserPreferencesProvider>
    </ThemeProvider>
  );
}
