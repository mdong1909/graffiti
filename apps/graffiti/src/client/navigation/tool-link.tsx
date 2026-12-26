import { SidebarLink } from "@graffiti/shell/Sidebar.tsx";
import type { SidebarLinkProps } from "@graffiti/shell/Sidebar.tsx";
import { ToolStageBadge } from "@graffiti/shell/ToolStageBadge.tsx";

import { getActiveMatch, toHref } from "~/client/url/href";
import type { Tool } from "~/tools/define";

type ToolLinkProps = Pick<SidebarLinkProps, "expanded" | "prefetch"> & {
  tool: Tool;
  isLocked: boolean;
};

/** A tool in the sidebar and the phone's menu. */
export const ToolLink = ({ tool, ...rest }: ToolLinkProps) => (
  <SidebarLink
    {...rest}
    href={toHref(tool.href)}
    name={tool.name}
    icon={tool.icon}
    color={tool.color}
    shortcut={tool.shortcut}
    end={tool.alpha && <ToolStageBadge tool={{ name: () => tool.name, alpha: tool.alpha }} />}
    activeMatch={getActiveMatch(tool.href)}
  />
);
