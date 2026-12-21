import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { cn } from '@graffiti/ui/lib/utils';
import { useRouter } from '@void/react';
import type { ReactNode } from 'react';

import { getLayoutMode } from '../../../../src/client/layout-mode';

export default function OrganisationLayout({ children }: { children: ReactNode }) {
  const currentOrganisation = useCurrentOrganisation();

  const { path } = useRouter();

  const layoutMode = getLayoutMode(path);

  // Note: We use a key to force a re-render if the team context changes.
  // This is required otherwise you would see the wrong page content.
  return (
    <div
      className={cn({
        'mx-auto w-full max-w-screen-xl px-4 md:px-8': layoutMode !== 'settings',
        'md:flex md:min-h-0 md:flex-1 md:flex-col': layoutMode === 'settings',
      })}
      key={currentOrganisation.url}
    >
      {children}
    </div>
  );
}
