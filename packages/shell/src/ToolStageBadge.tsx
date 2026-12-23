import { Badge } from "@graffiti/ui/Badge";
import { List } from "@mantine/core";

import { toolStage } from "./tools.ts";
import type { BaseTool } from "./tools.ts";

/**
 * How far along a tool is, beside its name wherever it's listed and in the header: "Soon" for
 * one that isn't built, "Alpha" for one that works but isn't polished. A quiet note, the same
 * badge either way, so only the word differs; draws nothing for a ready tool. Alpha ends in an
 * info icon and opens the tool's reasons like any info icon (on hover, focus, or tap), without
 * following the link it usually sits in. `explains={false}` leaves that out where the badge is
 * inside a control that can't hold another, like an option in Search, or has no room for it.
 */
export function ToolStageBadge({
  tool,
  explains = true,
  className,
}: {
  tool: BaseTool;
  explains?: boolean | undefined;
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
  if (stage === "alpha" && tool.alpha) {
    return (
      <Badge
        size="xs"
        className={className}
        details={
          explains
            ? {
                label: `Why ${tool.name()} is in alpha`,
                title: `${tool.name()} is in alpha`,
                content: (
                  <List size="sm" spacing={4} c="dimmed">
                    {tool.alpha.reasons.map((reason) => {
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
