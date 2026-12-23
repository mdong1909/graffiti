import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import { useShownUrl } from "@graffiti/shell/navigation.ts";
import { Sidebar, SidebarLink, useSidebarExpanded } from "@graffiti/shell/Sidebar.tsx";
import { TabBar, TabBarLink } from "@graffiti/shell/TabBar.tsx";
import { Mark } from "@graffiti/ui/Mark";
import { PencilRulerIcon, SprayBottleIcon, SwatchesIcon } from "@phosphor-icons/react";
import { useNavigation, useShared } from "@void/react";
import type { ReactNode } from "react";

import { SIDEBAR_COOKIE } from "../client/sidebar-cookie";
import { findToolForPath, TOOLS } from "../tools";
import { ColorSchemeButton } from "./color-scheme-button";

import classes from "./design-shell.module.css";

const APP = { name: "Graffiti Design" };

/** Graffiti's shell around every page here, with this app's own two entries over the tools. */
export const DesignShell = ({ children }: { children: ReactNode }) => {
  const shared = useShared();
  const isLoading = useNavigation().state === "loading";
  const tool = findToolForPath(useShownUrl().pathname);

  const [isExpanded, setIsExpanded] = useSidebarExpanded(shared.isSidebarExpanded, SIDEBAR_COOKIE);

  return (
    <div className={classes.frame}>
      <AppHeader
        app={APP}
        brand={
          <>
            <Mark color="plum" icon={SprayBottleIcon} />
            <span>Graffiti Design</span>
          </>
        }
        tool={
          tool ? { ...tool, name: () => tool.name, description: () => tool.description } : undefined
        }
        end={<ColorSchemeButton />}
        loading={isLoading}
      />

      <div className={classes.body}>
        <Sidebar
          expanded={isExpanded}
          onToggle={() => setIsExpanded(!isExpanded)}
          top={
            <>
              <SidebarLink
                href="/"
                name="Sketches"
                icon={PencilRulerIcon}
                expanded={isExpanded}
                activeMatch="exact"
              />
              <SidebarLink
                href="/ui"
                name="Design language"
                icon={SwatchesIcon}
                expanded={isExpanded}
              />
            </>
          }
        >
          {TOOLS.map(({ slug, href, name, icon, color }) => (
            <SidebarLink
              key={slug}
              href={href}
              name={name}
              icon={icon}
              color={color}
              expanded={isExpanded}
            />
          ))}
        </Sidebar>

        <main className={classes.main} aria-busy={isLoading || undefined}>
          {children}
        </main>
      </div>

      <TabBar>
        {TOOLS.filter((entry) => entry.isTab).map(({ slug, href, name, icon, color }) => (
          <TabBarLink key={slug} href={href} name={name} icon={icon} color={color} />
        ))}
      </TabBar>
    </div>
  );
};
