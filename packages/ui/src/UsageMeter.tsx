import { limitLevel } from "@graffiti/shared/limitLevel.ts";
import { RingProgress, Text } from "@mantine/core";
import type { ReactNode } from "react";

import { ComposerChip } from "./ComposerChip.tsx";
import { LIMIT_COLORS } from "./limitColors.ts";
import { Popover } from "./Popover.tsx";
import { ProgressLabel } from "./ProgressLabel.tsx";

import classes from "./composerParts.module.css";

/** One limit an account is measured against, and how much of it is used. */
export interface UsageWindow {
  /** "5-hour window", "Weekly", "Context window". */
  name: string;
  /** Under its bar: "resets at 3:40 PM", "this thread". */
  detail?: string | undefined;
  /** Percent used, 0 to 100. */
  value: number;
}

const windowColor = ({ value }: UsageWindow) => LIMIT_COLORS[limitLevel(value / 100)];

/**
 * How close an agent is to its limits, as a chip in a `Composer`'s bar: a small ring and the
 * percentage for the tightest window only, so it stays quiet until a limit matters, then amber
 * and red (`limitLevel`). Clicking it opens every window as a `ProgressLabel`, with a `note` under them (the plan and
 * account).
 */
export function UsageMeter({
  windows,
  note,
  children,
}: {
  windows: ReadonlyArray<UsageWindow>;
  note?: ReactNode | undefined;
  /** The app's own controls under the windows: Compact, the context window's breakdown. */
  children?: ReactNode | undefined;
}) {
  const tightest = windows.reduce<UsageWindow | null>(
    (most, each) => (most === null || each.value > most.value ? each : most),
    null,
  );
  if (tightest === null) {
    return null;
  }
  const used = Math.round(tightest.value);
  return (
    <Popover label="Usage" position="top" withArrow shadow="md">
      <Popover.Target>
        <ComposerChip
          aria-label={`${used}% of the ${tightest.name.toLowerCase()} used`}
          icon={
            <RingProgress
              size={18}
              thickness={3}
              roundCaps
              sections={[{ value: used, color: windowColor(tightest) }]}
            />
          }
        >
          {used}%
        </ComposerChip>
      </Popover.Target>
      <Popover.Dropdown>
        <div className={classes.usage}>
          {windows.map((each) => (
            <ProgressLabel
              key={each.name}
              label={each.name}
              value={each.value}
              color={windowColor(each)}
              captions={each.detail ? [{ text: each.detail }] : undefined}
            />
          ))}
          {note && (
            <Text size="xs" c="dimmed">
              {note}
            </Text>
          )}
          {children}
        </div>
      </Popover.Dropdown>
    </Popover>
  );
}
