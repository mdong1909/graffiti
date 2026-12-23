import { Mark } from "@graffiti/ui/Mark";
import { Group, Stack, Text } from "@mantine/core";
import { TrayIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { ToolMark } from "../ToolMark.tsx";
import type { BaseTool } from "../tools.ts";

/**
 * What a tool's home says when it has nothing to show: a row, flush left among the page's
 * sections rather than taking the page over. Given the `tool`, it leads with the tool's mark,
 * large, beside the tool's description, since the page has no intro line and a newcomer's empty
 * page is where they most need to know what it's for; then `children`, why it's empty, dimmed,
 * and `action`, the next step as a real button. A page that passes `action` hides its toolbar's
 * copy of that button while it's empty, so it shows once.
 *
 * Without the tool (a filter that matched nothing) it draws a smaller gray mark of `icon`. There
 * is no width cap: the text wraps at the page's column, like the page's other text.
 */
export function ToolHomeEmpty({
  tool,
  icon = TrayIcon,
  action,
  children,
}: {
  tool?: Pick<BaseTool, "description" | "icon" | "color"> | undefined;
  /** The gray mark's icon when there's no `tool`. */
  icon?: Icon | undefined;
  /** The next step, as a `Button`. */
  action?: ReactNode | undefined;
  children: ReactNode;
}) {
  return (
    <Group gap="md" wrap="nowrap" align="flex-start" py="md">
      {tool ? <ToolMark tool={tool} size="lg" /> : <Mark color="gray" icon={icon} size="md" />}
      <Stack gap={12} miw={0} pt={tool ? 4 : 9} style={{ textWrapStyle: "balance" }}>
        <Stack gap={6}>
          {tool && <Text fw={600}>{tool.description()}</Text>}
          <Text size="sm" c="dimmed">
            {children}
          </Text>
        </Stack>
        {action && <div>{action}</div>}
      </Stack>
    </Group>
  );
}
