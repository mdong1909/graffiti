import { cn } from "@graffiti/ui/lib/utils";
import { ListIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useEffect, useState } from "react";
import type { HTMLAttributes } from "react";

import { AccountMenu } from "../navigation/account-menu";
import { AppCommandMenu } from "../navigation/app-command-menu";
import { AppNavDesktop } from "../navigation/app-nav-desktop";
import { AppNavMobile } from "../navigation/app-nav-mobile";
import { BrandingLogo } from "./branding-logo";

import classes from "./app-header.module.css";

export type HeaderProps = HTMLAttributes<HTMLDivElement> & {
  /** Span the full viewport width instead of the centered 1280px container. */
  fullWidth?: boolean;
};

export const Header = ({ className, fullWidth = false, ...props }: HeaderProps) => {
  const [isCommandMenuOpen, setIsCommandMenuOpen] = useState(false);
  const [isHamburgerMenuOpen, setIsHamburgerMenuOpen] = useState(false);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      setScrollY(window.scrollY);
    };

    window.addEventListener("scroll", onScroll);

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(classes.header, className)}
      data-bordered={scrollY > 5 || fullWidth}
      {...props}
    >
      <div
        className={classes.container}
        data-full-width={fullWidth}
        data-testid="app-header-container"
      >
        <Link href="/" className={classes.logoLink}>
          <BrandingLogo className={classes.logo} />
        </Link>

        <AppNavDesktop setIsCommandMenuOpen={setIsCommandMenuOpen} />

        <div className={classes.accountMenu}>
          <AccountMenu />
        </div>

        <div className={classes.mobileActions}>
          <button
            type="button"
            className={classes.mobileButton}
            onClick={() => setIsCommandMenuOpen(true)}
          >
            <MagnifyingGlassIcon size={24} className={classes.mobileIcon} />
          </button>

          <button
            type="button"
            className={classes.mobileButton}
            onClick={() => setIsHamburgerMenuOpen(true)}
          >
            <ListIcon size={24} className={classes.mobileIcon} />
          </button>

          <AppCommandMenu open={isCommandMenuOpen} onOpenChange={setIsCommandMenuOpen} />

          <AppNavMobile
            isMenuOpen={isHamburgerMenuOpen}
            onMenuOpenChange={setIsHamburgerMenuOpen}
          />
        </div>
      </div>
    </header>
  );
};
