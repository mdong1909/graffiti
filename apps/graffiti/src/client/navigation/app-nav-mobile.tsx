import LogoImage from "@graffiti/assets/logo.png";
import { Sheet, SheetContent } from "@graffiti/ui/primitives/sheet";
import { ThemeSwitcher } from "@graffiti/ui/primitives/theme-switcher";
import { useSession } from "@graffiti/ui/providers/session";
import { Stack, Text } from "@mantine/core";
import { Link } from "@void/react";
import { useState } from "react";
import { auth } from "void/client";

import { toHref } from "~/client/url/href";
import { getVisibleTools } from "~/tools/registry";

import classes from "./app-nav-mobile.module.css";

export type AppNavMobileProps = {
  isMenuOpen: boolean;
  onMenuOpenChange?: (_value: boolean) => void;
};

export const AppNavMobile = ({ isMenuOpen, onMenuOpenChange }: AppNavMobileProps) => {
  const { team } = useSession();

  const [currentYear] = useState(() => new Date().getFullYear());

  const handleMenuItemClick = () => {
    onMenuOpenChange?.(false);
  };

  const links = [
    ...getVisibleTools(team?.currentTeamRole ?? null),
    {
      name: "Settings",
      href: "/settings/profile",
    },
  ];

  return (
    <Sheet open={isMenuOpen} onOpenChange={onMenuOpenChange}>
      <SheetContent className={classes.sheet}>
        <Link href="/" onClick={handleMenuItemClick}>
          <img
            src={LogoImage}
            alt="Graffiti Logo"
            className={classes.logo}
            width={84}
            height={25}
          />
        </Link>

        <Stack mt="xl" w="100%" align="flex-start" gap="md">
          {links.map(({ href, name }) => (
            <Link
              key={href}
              className={classes.navItem}
              href={toHref(href)}
              onClick={() => handleMenuItemClick()}
            >
              {name}
            </Link>
          ))}

          <button type="button" className={classes.navItem} onClick={async () => auth.signOut()}>
            Sign Out
          </button>
        </Stack>

        <Stack mt="auto" w="100%" gap="md">
          <div className={classes.themeSwitcher}>
            <ThemeSwitcher />
          </div>

          <Text size="sm" c="dimmed">
            © {currentYear} Graffiti, Inc.
            <br />
            All rights reserved.
          </Text>
        </Stack>
      </SheetContent>
    </Sheet>
  );
};
