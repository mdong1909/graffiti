import { Badge } from "@graffiti/ui/Badge";
import { List, VisuallyHidden } from "@mantine/core";

import { toolStage } from "./tools.ts";
import type { BaseTool } from "./tools.ts";

/**
 * How far along a tool is, beside its name wherever it's listed and in the header: "Soon" for
 * one that isn't built, "Alpha" for one that works but isn't polished. A quiet note, the same
 * badge either way, so only the word differs; draws nothing for a ready tool. Alpha with
 * reasons ends in an info icon and opens them like any info icon (on hover, focus, or tap),
 * without following the link it usually sits in. `explains={false}` leaves that out where the badge is
 * inside a control that can't hold another, like an option in Search, or has no room for it.
 * `isShort` draws alpha as the Greek letter α, for a tab with no room for the word; it's still read as "Alpha".
 */
export function ToolStageBadge({
  tool,
  explains = true,
  isShort = false,
  className,
}: {
  tool: Pick<BaseTool, "name" | "comingSoon" | "alpha">;
  explains?: boolean | undefined;
  isShort?: boolean | undefined;
  className?: string | undefined;
}) {
  const stage = toolStage(tool);
  if (stage === "soon") {
    return (
      <Badge size="xs" className={className}>
        Soon
      </Badge>
    );
  }
  if (stage === "alpha" && isShort) {
    return (
      <Badge size="xs" className={className}>
        <span aria-hidden>α</span>
        <VisuallyHidden>Alpha</VisuallyHidden>
      </Badge>
    );
  }
  if (stage === "alpha") {
    const reasons = typeof tool.alpha === "object" ? tool.alpha.reasons : undefined;
    return (
      <Badge
        size="xs"
        className={className}
        details={
          explains && reasons
            ? {
                label: `Why ${tool.name()} is in alpha`,
                title: `${tool.name()} is in alpha`,
                content: (
                  <List size="sm" spacing={4} c="dimmed">
                    {reasons.map((reason) => {
                      const worded = reason();
                      return <List.Item key={worded}>{worded}</List.Item>;
                    })}
                  </List>
                ),
              }
            : undefined
        }
      >
        Alpha
      </Badge>
    );
  }
  return null;
}
