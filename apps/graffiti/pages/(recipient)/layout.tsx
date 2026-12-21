import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { cn } from '@graffiti/ui/lib/utils';
import { useHead, useRouter } from '@void/react';
import type { ReactNode } from 'react';
import { useEffect } from 'react';

import { shouldHideRecipientHeader } from '../../src/client/layout-mode';
import { Header as AuthenticatedHeader } from '../../src/components/general/app-header';

/**
 * A layout for scenarios where the user is a recipient of a given resource and we do not care
 * whether they are authenticated or not, such as direct template access or signing.
 */
export default function RecipientLayout({ children }: { children: ReactNode }) {
  const { sessionData } = useOptionalSession();

  const { path } = useRouter();

  useHead({
    title: 'Sign Document',
    meta: [{ name: 'robots', content: 'noindex, nofollow, noarchive, nosnippet, noimageindex' }],
  });

  // The recipient branding styles target this class, and portaled content (dialogs, popovers)
  // mounts on <body>, outside this layout.
  useEffect(() => {
    document.body.classList.add('graffiti-branded');

    return () => document.body.classList.remove('graffiti-branded');
  }, []);

  const hideHeader = shouldHideRecipientHeader(path);

  return (
    <div className="min-h-screen">
      {!hideHeader && sessionData?.user && <AuthenticatedHeader />}

      <main
        className={cn({
          'mt-8 mb-8 px-4 md:mt-12 md:mb-12 md:px-8': !hideHeader,
        })}
      >
        {children}
      </main>
    </div>
  );
}
