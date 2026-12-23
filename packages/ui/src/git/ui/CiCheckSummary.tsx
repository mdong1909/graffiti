import { CI_CHECK_STATES } from "@graffiti/shared/git/checks.ts";
import type { CiCheckState } from "@graffiti/shared/git/checks.ts";
import { tintText } from "@graffiti/shared/theme/color.ts";
import { Group, Text, Tooltip } from "@mantine/core";

import { CI_CHECK_STATE_LOOKS } from "./CiCheckMark.tsx";

/**
 * A change's checks at a glance: each state's icon with how many are in it, failures first, and
 * states with none left out. Hovering a state lists its checks' names, so the one that failed is
 * a hover away from any row. For a row's end or a line beside a branch.
 */
export function CiCheckSummary({
  checks,
}: {
  checks: ReadonlyArray<{ readonly name: string; readonly state: CiCheckState }>;
}) {
  return (
    <Group gap={10} wrap="nowrap" component="span">
      {CI_CHECK_STATES.map((state) => {
        const names = checks.filter((check) => check.state === state).map((check) => check.name);
        if (names.length === 0) {
          return null;
        }
        const look = CI_CHECK_STATE_LOOKS[state];
        const words = `${String(names.length)} ${look.label.toLowerCase()}`;
        return (
          <Tooltip
            key={state}
            openDelay={200}
            multiline
            maw={280}
            label={`${words}: ${names.join(", ")}`}
          >
            <Group component="span" gap={3} wrap="nowrap" aria-label={words} role="img">
              <look.icon size={14} weight="bold" color={tintText(look.color)} aria-hidden />
              <Text span size="xs" fw={600} c={tintText(look.color)} aria-hidden>
                {names.length}
              </Text>
            </Group>
          </Tooltip>
        );
      })}
    </Group>
  );
}
