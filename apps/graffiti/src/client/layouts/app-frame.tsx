import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { Sidebar, SidebarLink, useSidebarExpanded } from "@graffiti/shell/Sidebar.tsx";
import { TabBar, TabBarLink } from "@graffiti/shell/TabBar.tsx";
import { useRouter, useShared } from "@void/react";
import type { ReactNode } from "react";

import { getActiveMatch, toHref } from "~/client/url/href";
import { SIDEBAR_COOKIE } from "~/shared/sidebar-cookie";
import { getToolForPath, getVisibleTools } from "~/tools/registry";

import { APP_PLACES, getPlaceForPath } from "../navigation/app-places";
import { AppBar } from "./app-bar";

import classes from "./app-frame.module.css";

type AppFrameProps = {
  access: MemberAccess | null;
  /** Notes about the whole app, over the page. */
  banners: ReactNode;
  children: ReactNode;
};

/**
 * The shell around every signed-in page: the bar on top and the sidebar of tools on the left, which a phone swaps
 * for tabs along the bottom. The window scrolls.
 */
export const AppFrame = ({ access, banners, children }: AppFrameProps) => {
  const shared = useShared();
  const { path } = useRouter();

  const [isExpanded, setIsExpanded] = useSidebarExpanded(shared.isSidebarExpanded, SIDEBAR_COOKIE);

  const tools = getVisibleTools(access);

  const tool = getToolForPath(path);
  const place = getPlaceForPath(path);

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
            : place && {
                name: () => place.name,
                icon: place.icon,
                color: place.color,
                href: place.href,
              }
        }
      />

      <div className={classes.body}>
        <div className={classes.sidebar}>
          <Sidebar
            aria-label="Main"
            data-testid="app-sidebar"
            expanded={isExpanded}
            onToggle={() => setIsExpanded(!isExpanded)}
            bottom={APP_PLACES.map(({ href, name, icon, color }) => (
              <SidebarLink
                key={href}
                href={toHref(href)}
                name={name}
                icon={icon}
                color={color}
                expanded={isExpanded}
                prefetch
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
                prefetch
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
        {tools.slice(0, TAB_LIMIT - APP_PLACES.length).map(({ href, name, icon, color }) => (
          <TabBarLink
            key={href}
            href={toHref(href)}
            name={name}
            icon={icon}
            color={color}
            activeMatch={getActiveMatch(href)}
            prefetch
          />
        ))}

        {APP_PLACES.map(({ href, name, icon, color }) => (
          <TabBarLink
            key={href}
            href={toHref(href)}
            name={name}
            icon={icon}
            color={color}
            prefetch
          />
        ))}
      </TabBar>
    </div>
  );
};

/** What fits across any phone. */
const TAB_LIMIT = 5;
