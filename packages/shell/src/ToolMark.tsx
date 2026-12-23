import { Mark } from "@graffiti/ui/Mark";
import type { MarkSize } from "@graffiti/ui/Mark";

import type { BaseTool } from "./tools.ts";

/**
 * A tool's mark: its icon on its color's tint, the same squircle wherever the tool appears (its
 * tile, its header, search, the bell). A tool without a color takes the primary, plum.
 */
export function ToolMark({
  tool,
  size,
  unread,
}: {
  tool: Pick<BaseTool, "icon" | "color">;
  size?: MarkSize | undefined;
  /** The bell's red dot on its corner. */
  unread?: boolean | undefined;
}) {
  return <Mark color={tool.color ?? "plum"} icon={tool.icon} size={size} unread={unread} />;
}
