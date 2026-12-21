import LogoIcon from '@graffiti/assets/logo_icon.png';
import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Link, useHead } from '@void/react';
import { PlusIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';

import { Header as AuthenticatedHeader } from '../../src/components/general/app-header';
import { BrandingLogo } from '../../src/components/general/branding-logo';

export default function PublicProfileLayout({ children }: { children: ReactNode }) {
  const { sessionData } = useOptionalSession();

  const [scrollY, setScrollY] = useState(0);

  useHead({
    title: 'Profile',
  });

  useEffect(() => {
    const onScroll = () => {
      setScrollY(window.scrollY);
    };

    window.addEventListener('scroll', onScroll);

    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-screen">
      {sessionData ? (
        <AuthenticatedHeader />
      ) : (
        <header
          className={cn(
            'sticky top-0 z-[60] flex h-16 w-full items-center border-b border-b-transparent bg-background/95 backdrop-blur duration-200 supports-backdrop-blur:bg-background/60',
            scrollY > 5 && 'border-b-border',
          )}
        >
          <div className="mx-auto flex w-full max-w-screen-xl items-center justify-between gap-x-4 px-4 md:px-8">
            <Link
              href="/"
              className="rounded-md ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:inline"
            >
              <BrandingLogo className="hidden h-6 w-auto sm:block" />

              <img
                src={LogoIcon}
                alt="Graffiti Logo"
                width={48}
                height={48}
                className="h-10 w-auto sm:hidden dark:invert"
              />
            </Link>

            <div className="flex flex-row items-center justify-center">
              <p className="mr-4 text-muted-foreground">
                <span className="text-sm sm:hidden">Want your own public profile?</span>
                <span className="hidden text-sm sm:block">Like to have your own public profile with agreements?</span>
              </p>

              <Button asChild variant="secondary">
                <Link href="/signup">
                  <div className="hidden flex-row items-center sm:flex">
                    <PlusIcon className="mr-1 h-5 w-5" />
                    Create now
                  </div>

                  <span className="sm:hidden">Create</span>
                </Link>
              </Button>
            </div>
          </div>
        </header>
      )}

      <main className="my-8 px-4 md:my-12 md:px-8">{children}</main>
    </div>
  );
}
