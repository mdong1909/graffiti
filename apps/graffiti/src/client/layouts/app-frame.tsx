import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { Sidebar, SidebarLink, useSidebarExpanded } from "@graffiti/shell/Sidebar.tsx";
import { TabBar, TabBarLink } from "@graffiti/shell/TabBar.tsx";
import { useRouter, useShared } from "@void/react";
import type { ReactNode } from "react";

import { getActiveMatch, toHref } from "~/client/url/href";
import { SIDEBAR_COOKIE } from "~/shared/sidebar-cookie";
import { getToolForPath, getVisibleTools } from "~/tools/registry";

import { getAppPlaces, getPlaceForPath } from "../navigation/app-places";
import { AppBar } from "./app-bar";

import classes from "./app-frame.module.css";

type AppFrameProps = {
  role: TeamMemberRole | null;
  /** Notes about the whole app, over the page. */
  banners: ReactNode;
  children: ReactNode;
};

/**
 * The shell around every signed-in page: the bar on top and the sidebar of tools on the left, which a phone swaps
 * for tabs along the bottom. The window scrolls.
 */
export const AppFrame = ({ role, banners, children }: AppFrameProps) => {
  const shared = useShared();
  const { path } = useRouter();

  const [isExpanded, setIsExpanded] = useSidebarExpanded(shared.isSidebarExpanded, SIDEBAR_COOKIE);

  const tools = getVisibleTools(role);
  const places = getAppPlaces(role);

  const tool = getToolForPath(path);

  return (
    <div className={classes.frame}>
      <AppBar
        tool={
          tool
            ? {
                name: () => tool.name,
                description: () => tool.description,
                icon: tool.icon,
                color: tool.color,
                href: tool.href,
              }
            : undefined
        }
        place={getPlaceForPath(path)}
      />

      <div className={classes.body}>
        <div className={classes.sidebar}>
          <Sidebar
            aria-label="Main"
            data-testid="app-sidebar"
            expanded={isExpanded}
            onToggle={() => setIsExpanded(!isExpanded)}
            bottom={places.map(({ href, name, icon }) => (
              <SidebarLink
                key={href}
                href={toHref(href)}
                name={name}
                icon={icon}
                expanded={isExpanded}
              />
            ))}
          >
            {tools.map(({ href, name, icon, color }) => (
              <SidebarLink
                key={href}
                href={toHref(href)}
                name={name}
                icon={icon}
                color={color}
                expanded={isExpanded}
                activeMatch={getActiveMatch(href)}
              />
            ))}
          </Sidebar>
        </div>

        <div className={classes.content}>
          {banners}

          <main className={classes.main}>{children}</main>
        </div>
      </div>

      <TabBar className={classes.tabs} aria-label="Main">
        {tools.slice(0, TAB_LIMIT - places.length).map(({ href, name, icon, color }) => (
          <TabBarLink
            key={href}
            href={toHref(href)}
            name={name}
            icon={icon}
            color={color}
            activeMatch={getActiveMatch(href)}
          />
        ))}

        {places.map(({ href, name, icon }) => (
          <TabBarLink key={href} href={toHref(href)} name={name} icon={icon} />
        ))}
      </TabBar>
    </div>
  );
};

/** What fits across any phone. */
const TAB_LIMIT = 5;
