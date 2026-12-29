import { useKeyboardOpen, useVisibleArea } from "@graffiti/client/keyboard.ts";
import type { TeamSession } from "@graffiti/shared/types/team/team-session.ts";
import { PAGE_ACCENT_WASH_CLASS } from "@graffiti/shell/layouts/PageAccentWash.tsx";
import { useShownUrl } from "@graffiti/shell/navigation.ts";
import { Sidebar, SidebarLink, useSidebarExpanded } from "@graffiti/shell/Sidebar.tsx";
import { TabBar, TabBarLink } from "@graffiti/shell/TabBar.tsx";
import { ToolStageBadge } from "@graffiti/shell/ToolStageBadge.tsx";
import { UnreadMark } from "@graffiti/ui/UnreadMark";
import { useRouter, useShared } from "@void/react";
import { useRef } from "react";
import type { ReactNode } from "react";

import { getActiveMatch, toHref } from "~/client/url/href";
import { SIDEBAR_COOKIE } from "~/shared/sidebar-cookie";
import { FILES_PATH } from "~/tools/files/paths";
import { getVisibleTools, isToolLocked } from "~/tools/registry";

import { APP_PLACES } from "../navigation/app-places";
import { ToolLink } from "../navigation/tool-link";
import { useLoadPictures } from "../navigation/use-load-pictures";
import { useLoadTools } from "../navigation/use-load-tools";
import { hasUnread } from "../notifications/notification-tool";
import { useNotifications } from "../notifications/notifications-provider";
import { AppBar } from "./app-bar";
import { getHeaderTool } from "./header-tool";

import classes from "./app-frame.module.css";

type AppFrameProps = {
  team: TeamSession | null;
  /** Notes about the whole app, over the page. */
  banners: ReactNode;
  children: ReactNode;
};

/**
 * The shell around every signed-in page: the bar on top and the sidebar of tools on the left, which a phone swaps
 * for tabs along the bottom. The window scrolls.
 */
export const AppFrame = ({ team, banners, children }: AppFrameProps) => {
  const shared = useShared();
  const { path } = useRouter();
  const { unread } = useNotifications();

  const frame = useRef<HTMLDivElement>(null);
  const isKeyboardOpen = useKeyboardOpen();

  useVisibleArea(frame, isKeyboardOpen);

  const [isExpanded, setIsExpanded] = useSidebarExpanded(shared.isSidebarExpanded, SIDEBAR_COOKIE);

  const tools = getVisibleTools(team?.access ?? null);

  useLoadTools(tools);
  useLoadPictures({
    hasFiles: tools.some(({ href }) => href === FILES_PATH),
    hasHome: tools.some(({ href }) => href === "/"),
  });

  // It names the page on its way as soon as a link is clicked, as the sidebar does. One without this header, such as the
  // editor, leaves it as it was until that page takes over.
  const { pathname } = useShownUrl();
  const headerTool = getHeaderTool(pathname) ?? getHeaderTool(path);

  return (
    <div
      ref={frame}
      className={classes.frame}
      data-pull-surface
      data-keyboard={isKeyboardOpen || undefined}
    >
      <div className={classes.header}>
        <AppBar tool={headerTool} />
      </div>

      <div className={classes.body}>
        <div className={classes.sidebar}>
          <Sidebar
            aria-label="Main"
            data-testid="app-sidebar"
            expanded={isExpanded}
            onToggle={() => setIsExpanded(!isExpanded)}
            bottom={APP_PLACES.map(({ href, name, icon, color, shortcut }) => (
              <SidebarLink
                key={href}
                href={toHref(href)}
                name={name}
                icon={icon}
                color={color}
                shortcut={shortcut}
                expanded={isExpanded}
                prefetch
              />
            ))}
          >
            {tools.map((each) => (
              <ToolLink
                key={each.href}
                tool={each}
                isLocked={isToolLocked(each, team)}
                expanded={isExpanded}
                prefetch
              />
            ))}
          </Sidebar>
        </div>

        <div className={classes.content}>
          {banners}

          <main className={`${classes.main} ${PAGE_ACCENT_WASH_CLASS}`}>{children}</main>
        </div>
      </div>

      <div className={classes.foot}>
        <TabBar className={classes.tabs} aria-label="Main">
          {tools.slice(0, TAB_LIMIT - APP_PLACES.length).map((each) => (
            <TabBarLink
              key={each.href}
              href={toHref(each.href)}
              name={each.name}
              icon={each.icon}
              color={each.color}
              activeMatch={getActiveMatch(each.href)}
              isLocked={isToolLocked(each, team)}
              mark={(icon) => (
                <UnreadMark isUnread={hasUnread(toHref(each.href), unread)}>{icon}</UnreadMark>
              )}
              badge={
                each.alpha && (
                  <ToolStageBadge tool={{ name: () => each.name, alpha: each.alpha }} isShort />
                )
              }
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
    </div>
  );
};

/** What fits across any phone. */
const TAB_LIMIT = 5;
