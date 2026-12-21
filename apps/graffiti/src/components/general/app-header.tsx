import { getRootHref } from '@graffiti/lib/utils/params';
import { cn } from '@graffiti/ui/lib/utils';
import { Link, useParams } from '@void/react';
import { MenuIcon, SearchIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { HTMLAttributes } from 'react';
import { toHref } from '~/client/href';

import { BrandingLogo } from '~/components/general/branding-logo';

import { AppCommandMenu } from './app-command-menu';
import { AppNavDesktop } from './app-nav-desktop';
import { AppNavMobile } from './app-nav-mobile';
import { TeamMenuSwitcher } from './team-menu-switcher';

export type HeaderProps = HTMLAttributes<HTMLDivElement> & {
  /** Span the full viewport width instead of the centered max-w-screen-xl container. */
  fullWidth?: boolean;
};

export const Header = ({ className, fullWidth = false, ...props }: HeaderProps) => {
  const params = useParams();

  const [isCommandMenuOpen, setIsCommandMenuOpen] = useState(false);
  const [isHamburgerMenuOpen, setIsHamburgerMenuOpen] = useState(false);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      setScrollY(window.scrollY);
    };

    window.addEventListener('scroll', onScroll);

    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={cn(
        'sticky top-0 z-[60] flex h-16 w-full items-center border-b border-b-transparent bg-background/95 backdrop-blur duration-200 supports-backdrop-blur:bg-background/60',
        (scrollY > 5 || fullWidth) && 'border-b-border',
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          'mx-auto flex w-full items-center justify-between gap-x-4 px-4 md:justify-normal',
          fullWidth ? 'md:px-6' : 'max-w-screen-xl md:px-8',
        )}
        data-testid="app-header-container"
      >
        <Link
          href={toHref(getRootHref(params))}
          className="hidden rounded-md ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:inline"
        >
          <BrandingLogo className="h-6 w-auto" />
        </Link>

        <AppNavDesktop setIsCommandMenuOpen={setIsCommandMenuOpen} />

        <div className="md:ml-4">
          <TeamMenuSwitcher />
        </div>

        <div className="flex flex-row items-center space-x-4 md:hidden">
          <button type="button" onClick={() => setIsCommandMenuOpen(true)}>
            <SearchIcon className="h-6 w-6 text-muted-foreground" />
          </button>

          <button type="button" onClick={() => setIsHamburgerMenuOpen(true)}>
            <MenuIcon className="h-6 w-6 text-muted-foreground" />
          </button>

          <AppCommandMenu open={isCommandMenuOpen} onOpenChange={setIsCommandMenuOpen} />

          <AppNavMobile isMenuOpen={isHamburgerMenuOpen} onMenuOpenChange={setIsHamburgerMenuOpen} />
        </div>
      </div>
    </header>
  );
};
