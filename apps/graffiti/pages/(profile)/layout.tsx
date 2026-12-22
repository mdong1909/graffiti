import LogoIcon from "@graffiti/assets/logo_icon.png";
import { useOptionalSession } from "@graffiti/lib/client-only/providers/session";
import { Button } from "@graffiti/ui/primitives/button";
import { Group, Text } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";
import { Link, useHead } from "@void/react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";

import { Header as AuthenticatedHeader } from "../../src/components/general/app-header";
import { BrandingLogo } from "../../src/components/general/branding-logo";

import classes from "../../src/components/pages/profile/profile.module.css";

export default function PublicProfileLayout({ children }: { children: ReactNode }) {
  const { sessionData } = useOptionalSession();

  const [scrollY, setScrollY] = useState(0);

  useHead({
    title: "Profile",
  });

  useEffect(() => {
    const onScroll = () => {
      setScrollY(window.scrollY);
    };

    window.addEventListener("scroll", onScroll);

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className={classes.root}>
      {sessionData ? (
        <AuthenticatedHeader />
      ) : (
        <header className={classes.header} data-scrolled={scrollY > 5 || undefined}>
          <div className={classes.headerInner}>
            <Link href="/" className={classes.homeLink}>
              <BrandingLogo className={classes.logoWide} />

              <img
                src={LogoIcon}
                alt="Graffiti Logo"
                width={48}
                height={48}
                className={classes.logoIcon}
              />
            </Link>

            <Group gap={0} justify="center" wrap="nowrap">
              <Text c="dimmed" size="sm" mr="md">
                <span className={classes.narrowOnly}>Want your own public profile?</span>
                <span className={classes.wideOnly}>
                  Like to have your own public profile with agreements?
                </span>
              </Text>

              <Button asChild variant="secondary">
                <Link href="/signup">
                  <span className={classes.wideOnly}>
                    <PlusIcon size={24} className={classes.ctaIcon} />
                    Create now
                  </span>

                  <span className={classes.narrowOnly}>Create</span>
                </Link>
              </Button>
            </Group>
          </div>
        </header>
      )}

      <main className={classes.main}>{children}</main>
    </div>
  );
}
