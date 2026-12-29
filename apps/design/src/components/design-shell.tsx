import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import { PAGE_ACCENT_WASH_CLASS } from "@graffiti/shell/layouts/PageAccentWash.tsx";
import { useShownUrl } from "@graffiti/shell/navigation.ts";
import { Sidebar, SidebarLink, useSidebarExpanded } from "@graffiti/shell/Sidebar.tsx";
import { TabBar, TabBarLink } from "@graffiti/shell/TabBar.tsx";
import {
  EnvelopeSimpleIcon,
  ImagesIcon,
  PencilRulerIcon,
  SwatchesIcon,
} from "@phosphor-icons/react";
import { useNavigation, useShared } from "@void/react";
import type { ReactNode } from "react";

import { SIDEBAR_COOKIE } from "../client/sidebar-cookie";
import { findSketch } from "../sketches";
import { parseSketchView } from "../sketches/view";
import { findToolForPath, TOOLS } from "../tools";
import { ColorSchemeButton } from "./color-scheme-button";

import classes from "./design-shell.module.css";

const APP = { name: "Graffiti Design" };

/** Graffiti's shell around every page here, with this app's own entries over the tools. */
export const DesignShell = ({ children }: { children: ReactNode }) => {
  const shared = useShared();
  const isLoading = useNavigation().state === "loading";
  const url = useShownUrl();
  const tool = findToolForPath(url.pathname);

  const [isExpanded, setIsExpanded] = useSidebarExpanded(shared.isSidebarExpanded, SIDEBAR_COOKIE);

  if (isWholeSketch(url)) {
    return <div className={classes.frame}>{children}</div>;
  }

  return (
    <div className={classes.frame}>
      <AppHeader
        app={APP}
        brand={<img src="/favicon.svg" alt="" width={28} height={28} />}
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
              <SidebarLink
                href="/emails"
                name="Emails"
                icon={EnvelopeSimpleIcon}
                expanded={isExpanded}
              />
              <SidebarLink href="/gravity" name="Gravity" icon={ImagesIcon} expanded={isExpanded} />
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

        <main
          className={`${classes.main} ${PAGE_ACCENT_WASH_CLASS}`}
          aria-busy={isLoading || undefined}
        >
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

/** A sketch with a shell of its own, shown bare. */
const isWholeSketch = ({ pathname, searchParams }: URL) => {
  const [, , tool = "", name = ""] = pathname.split("/");

  return (
    parseSketchView(searchParams.get("view") ?? undefined) === "bare" &&
    findSketch(tool, name)?.sketch.hasOwnShell === true
  );
};
