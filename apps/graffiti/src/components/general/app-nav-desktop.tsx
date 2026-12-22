import { useSession } from "@graffiti/lib/client-only/providers/session";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Link, useRouter } from "@void/react";
import { AnimatePresence, motion } from "framer-motion";
import type { HTMLAttributes } from "react";
import { useEffect, useMemo, useState } from "react";
import { toHref } from "~/client/href";

import classes from "./app-nav-desktop.module.css";

import { useOptionalCurrentTeam } from "~/providers/team";

export type AppNavDesktopProps = HTMLAttributes<HTMLDivElement> & {
  setIsCommandMenuOpen: (value: boolean) => void;
};

export const AppNavDesktop = ({
  className,
  setIsCommandMenuOpen,
  ...props
}: AppNavDesktopProps) => {
  const { teams } = useSession();

  const router = useRouter();

  const pathname = router.path;

  const [modifierKey, setModifierKey] = useState(() => "Ctrl");

  const currentTeam = useOptionalCurrentTeam();

  useEffect(() => {
    const userAgent = typeof navigator !== "undefined" ? navigator.userAgent : "unknown";
    const isMacOS = /Macintosh|Mac\s+OS\s+X/i.test(userAgent);

    setModifierKey(isMacOS ? "⌘" : "Ctrl");
  }, []);

  const menuNavigationLinks = useMemo(() => {
    let teamUrl = currentTeam?.url || null;

    if (!teamUrl && teams.length === 1) {
      teamUrl = teams[0].url;
    }

    if (!teamUrl) {
      return [];
    }

    return [
      {
        href: `/t/${teamUrl}/documents`,
        label: "Documents",
      },
    ];
  }, [currentTeam, teams]);

  return (
    <div className={cn(classes.root, className)} {...props}>
      <div>
        <AnimatePresence>
          {menuNavigationLinks.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={classes.links}
            >
              {menuNavigationLinks.map(({ href, label }) => (
                <Link
                  key={href}
                  href={toHref(href)}
                  className={classes.link}
                  data-active={pathname?.startsWith(href) ?? false}
                >
                  {label}
                </Link>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Button
        variant="outline"
        className={classes.search}
        onClick={() => setIsCommandMenuOpen(true)}
      >
        <span className={classes.searchLabel}>
          <MagnifyingGlassIcon size={20} />
          Search
        </span>

        <kbd className={classes.shortcut}>{modifierKey}+K</kbd>
      </Button>
    </div>
  );
};
