import { useIsMounted } from "@graffiti/client/hooks/use-is-mounted.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { useSession } from "@graffiti/ui/providers/session";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Link, useRouter } from "@void/react";
import { AnimatePresence, motion } from "framer-motion";
import type { HTMLAttributes } from "react";

import { toHref } from "~/client/url/href";
import { getToolForPath, getVisibleTools } from "~/tools/registry";

import classes from "./app-nav-desktop.module.css";

export type AppNavDesktopProps = HTMLAttributes<HTMLDivElement> & {
  setIsCommandMenuOpen: (value: boolean) => void;
};

export const AppNavDesktop = ({
  className,
  setIsCommandMenuOpen,
  ...props
}: AppNavDesktopProps) => {
  const { team } = useSession();

  const router = useRouter();

  const isMounted = useIsMounted();

  // Read only once hydrated: the server cannot know the platform, so it renders "Ctrl".
  const modifierKey =
    isMounted && /Macintosh|Mac\s+OS\s+X/i.test(navigator.userAgent) ? "⌘" : "Ctrl";

  const tools = getVisibleTools(team?.currentTeamRole ?? null);
  const activeTool = getToolForPath(router.path);

  return (
    <div className={cn(classes.root, className)} {...props}>
      <div>
        <AnimatePresence>
          {tools.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={classes.links}
            >
              {tools.map((tool) => (
                <Link
                  key={tool.href}
                  href={toHref(tool.href)}
                  className={classes.link}
                  data-active={tool === activeTool}
                >
                  {tool.name}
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
