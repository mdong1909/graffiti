import { Badge, toneColor } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";
import { Loader, Tooltip } from "@mantine/core";
import {
  CheckCircleIcon,
  ClockCounterClockwiseIcon,
  ClockIcon,
  PlugIcon,
  PlugsIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import type { IntegrationState } from "./integrations.ts";

const STATUS_LOOKS: Record<IntegrationState, { label: string; tone: BadgeTone; icon: Icon }> = {
  connected: { label: "Connected", tone: "positive", icon: CheckCircleIcon },
  works: { label: "Works for everyone", tone: "positive", icon: CheckCircleIcon },
  connect: { label: "Not connected", tone: "warning", icon: PlugsIcon },
  optional: { label: "Optional", tone: "neutral", icon: PlugIcon },
  lapsed: { label: "Expired", tone: "neutral", icon: ClockCounterClockwiseIcon },
  unavailable: { label: "Not available yet", tone: "neutral", icon: ClockIcon },
};

/**
 * Where a service stands for the viewer, drawn the same on its page and in the header's list:
 * a badge with its icon, or just the icon where a row has no room for words. `undefined` while
 * the viewer's accounts load draws the badge's placeholder; `busy` swaps the icon for a spinner
 * while a connection changes.
 */
export function IntegrationStatus({
  state,
  busy = false,
  iconOnly = false,
}: {
  state: IntegrationState | undefined;
  busy?: boolean | undefined;
  iconOnly?: boolean | undefined;
}) {
  const look = state ? STATUS_LOOKS[state] : undefined;
  if (iconOnly) {
    if (!look) {
      return null;
    }
    const color = `var(--mantine-color-${toneColor(look.tone)}-filled)`;
    return (
      <Tooltip label={look.label}>
        <look.icon size={16} weight="fill" color={color} aria-label={look.label} role="img" />
      </Tooltip>
    );
  }
  const icon = busy ? (
    <Loader size={12} color="currentColor" />
  ) : (
    look && <look.icon size={12} weight="fill" aria-hidden />
  );
  return (
    <Badge tone={look?.tone} icon={icon}>
      {look?.label}
    </Badge>
  );
}
