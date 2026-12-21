import LogoImage from '@graffiti/assets/logo.png';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { Sheet, SheetContent } from '@graffiti/ui/primitives/sheet';
import { ThemeSwitcher } from '@graffiti/ui/primitives/theme-switcher';
import { Link } from '@void/react';
import { useMemo } from 'react';
import { auth } from 'void/client';
import { toHref } from '~/client/href';

import { useOptionalCurrentTeam } from '~/providers/team';

export type AppNavMobileProps = {
  isMenuOpen: boolean;
  onMenuOpenChange?: (_value: boolean) => void;
};

export const AppNavMobile = ({ isMenuOpen, onMenuOpenChange }: AppNavMobileProps) => {
  const { organisations } = useSession();

  const currentTeam = useOptionalCurrentTeam();

  const handleMenuItemClick = () => {
    onMenuOpenChange?.(false);
  };

  const menuNavigationLinks = useMemo(() => {
    const navigationTeam =
      currentTeam ??
      (organisations.length === 1 && organisations[0].teams.length === 1 ? organisations[0].teams[0] : null);

    if (!navigationTeam) {
      return [
        {
          href: '/settings/profile',
          text: 'Settings',
        },
      ];
    }

    const teamUrl = navigationTeam.url;

    return [
      {
        href: `/t/${teamUrl}/documents`,
        text: 'Documents',
      },
      {
        href: '/settings/profile',
        text: 'Settings',
      },
    ];
  }, [currentTeam, organisations]);

  return (
    <Sheet open={isMenuOpen} onOpenChange={onMenuOpenChange}>
      <SheetContent className="flex w-full max-w-[350px] flex-col">
        <Link href="/" onClick={handleMenuItemClick}>
          <img src={LogoImage} alt="Graffiti Logo" className="dark:invert" width={170} height={25} />
        </Link>

        <div className="mt-8 flex w-full flex-col items-start gap-y-4">
          {menuNavigationLinks.map(({ href, text }) => (
            <Link
              key={href}
              className="flex items-center gap-2 font-semibold text-2xl text-foreground hover:text-foreground/80"
              href={toHref(href)}
              onClick={() => handleMenuItemClick()}
            >
              {text}
            </Link>
          ))}

          <button
            type="button"
            className="font-semibold text-2xl text-foreground hover:text-foreground/80"
            onClick={async () => auth.signOut()}
          >
            Sign Out
          </button>
        </div>

        <div className="mt-auto flex w-full flex-col space-y-4 self-end">
          <div className="w-fit">
            <ThemeSwitcher />
          </div>

          <p className="text-muted-foreground text-sm">
            © {new Date().getFullYear()} Graffiti, Inc.
            <br />
            All rights reserved.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
};
