import { SidebarLink } from "@graffiti/shell/Sidebar.tsx";
import type { SidebarLinkProps } from "@graffiti/shell/Sidebar.tsx";
import { ToolStageBadge } from "@graffiti/shell/ToolStageBadge.tsx";
import { UnreadMark } from "@graffiti/ui/UnreadMark";

import { getActiveMatch, toHref } from "~/client/url/href";
import type { Tool } from "~/tools/define";

import { hasUnread } from "../notifications/notification-tool";
import { useNotifications } from "../notifications/notifications-provider";

type ToolLinkProps = Pick<SidebarLinkProps, "expanded" | "prefetch"> & {
  tool: Tool;
  isLocked: boolean;
};

/** A tool in the sidebar and the phone's menu. */
export const ToolLink = ({ tool, ...rest }: ToolLinkProps) => {
  const { unread } = useNotifications();

  return (
    <SidebarLink
      {...rest}
      href={toHref(tool.href)}
      name={tool.name}
      icon={tool.icon}
      color={tool.color}
      shortcut={tool.shortcut}
      end={tool.alpha && <ToolStageBadge tool={{ name: () => tool.name, alpha: tool.alpha }} />}
      activeMatch={getActiveMatch(tool.href)}
      mark={(icon) => (
        <UnreadMark isUnread={hasUnread(toHref(tool.href), unread)}>{icon}</UnreadMark>
      )}
    />
  );
};
