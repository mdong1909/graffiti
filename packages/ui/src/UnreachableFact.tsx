/// <reference types="fbtee/ReactTypes.d.ts" />

import type { PartRetry } from "@graffiti/client/errors/usePartRetry.ts";
import { ActionIcon, Group, Text, Tooltip } from "@mantine/core";
import { ArrowClockwiseIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

/**
 * A fact's value when it couldn't be read, under its label in a page's side column: "Didn’t load"
 * and Retry. `retry` (`usePartRetry`) asks again, by itself too, as for `UnreachableServiceRow`. The
 * label says what's missing, so an empty one never reads as there being none.
 *
 * ```tsx
 * { label: "On call", value: <UnreachableFact retry={usePartRetry(refetch)} /> }
 * ```
 */
export function UnreachableFact({ retry: { retry, retrying } }: { retry: PartRetry }) {
  const label = fbs("Retry", "Button beside a fact that didn't load, asking for it again");
  return (
    <Group component="span" gap={6} wrap="nowrap" display="inline-flex">
      <WarningCircleIcon
        size={16}
        weight="fill"
        style={{ color: "var(--mantine-color-yellow-6)", flex: "none" }}
      />
      <Text span size="sm">
        <fbt desc="The value of a fact in a page's side column that couldn't be read, under a label naming it, like On call">
          Didn’t load
        </fbt>
      </Text>
      <Tooltip label={label}>
        <ActionIcon size="sm" loading={retrying} aria-label={label} onClick={() => void retry()}>
          <ArrowClockwiseIcon size={14} />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
}
