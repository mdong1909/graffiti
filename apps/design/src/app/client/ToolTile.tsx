import { ToolMark } from "@graffiti/shell/ToolMark.tsx";
import { ToolStageBadge } from "@graffiti/shell/ToolStageBadge.tsx";
import { Tile } from "@graffiti/ui/Tile";
import type { ReactElement, ReactNode } from "react";

import type { NavTool } from "../tools/registry.ts";
import { ToolUnreadMark } from "./ToolUnreadMark.tsx";

/**
 * A tool as a `Tile`: its mark (with the bell's red dot while something from it is unread), its
 * name, and its Soon or Alpha badge, dashed while it isn't built. Stacked, as All tools lays it
 * out, it takes the large mark and its description.
 */
export function ToolTile({
  tool,
  layout = "row",
  bordered,
  meta,
  title,
  linked = true,
  wrap,
}: {
  tool: NavTool;
  layout?: "row" | "stacked";
  bordered?: boolean;
  /** The line under its name; stacked tiles show the tool's description. */
  meta?: ReactNode;
  /** A longer description, shown on hover. */
  title?: string;
  /** Off where something around it is the link, like a combobox option. */
  linked?: boolean;
  wrap?: (tile: ReactElement) => ReactNode;
}) {
  return (
    <Tile
      href={linked ? tool.href : undefined}
      mark={
        <ToolUnreadMark href={tool.href}>
          <ToolMark tool={tool} size={layout === "stacked" ? "lg" : "sm"} />
        </ToolUnreadMark>
      }
      name={tool.name()}
      meta={meta ?? (layout === "stacked" ? tool.description() : undefined)}
      badge={<ToolStageBadge tool={tool} explains={linked} />}
      layout={layout}
      bordered={bordered}
      soon={Boolean(tool.comingSoon)}
      title={title}
      wrap={wrap}
    />
  );
}
