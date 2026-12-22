import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { cn } from '@graffiti/ui/lib/utils';
import { useHead, useRouter } from '@void/react';
import type { ReactNode } from 'react';
import { useEffect } from 'react';

import { shouldHideRecipientHeader } from '../../src/client/layout-mode';
import { Header as AuthenticatedHeader } from '../../src/components/general/app-header';
import classes from '../../src/components/general/recipient-layout.module.css';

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
    <div className={classes.root}>
      {!hideHeader && sessionData?.user && <AuthenticatedHeader />}

      <main className={cn(!hideHeader && classes.main)}>{children}</main>
    </div>
  );
}
