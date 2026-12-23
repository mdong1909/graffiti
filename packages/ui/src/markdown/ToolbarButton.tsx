import { Button, Tooltip } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";

import { ToolbarTip } from "./ToolbarTip.tsx";

/**
 * A labeled button in one of the editor's floating toolbars, drawn like the formatting
 * toolbar's block button. `primary` is the accent, for the action someone most likely wants;
 * `keys` go in its tooltip.
 */
export function ToolbarButton({
  icon: ButtonIcon,
  label,
  keys,
  primary = false,
  onClick,
}: {
  icon: Icon;
  label: string;
  keys?: ReadonlyArray<string> | undefined;
  primary?: boolean | undefined;
  onClick: () => void;
}) {
  const button = (
    <Button
      variant={primary ? "light" : "subtle"}
      {...(!primary && { color: "gray" })}
      size="compact-sm"
      h={28}
      px={8}
      fw={primary ? 500 : 400}
      {...(!primary && { c: "var(--mantine-color-text)" })}
      leftSection={<ButtonIcon size={16} />}
      onClick={onClick}
    >
      {label}
    </Button>
  );
  return keys ? (
    <Tooltip label={<ToolbarTip label={label} keys={keys} />} openDelay={400}>
      {button}
    </Tooltip>
  ) : (
    button
  );
}
