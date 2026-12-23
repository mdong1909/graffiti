import type { CiCheckState } from "@graffiti/shared/git/checks.ts";
import { tintText } from "@graffiti/shared/theme/color.ts";
import { Box, Group, Text, Tooltip } from "@mantine/core";
import {
  CheckCircleIcon,
  GitMergeIcon,
  HourglassIcon,
  SpinnerGapIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import type { Action } from "../../actions.ts";
import type { BadgeTone } from "../../Badge.tsx";
import { toneColor } from "../../Badge.tsx";
import { ListRow } from "../../ListRow.tsx";
import { CiCheckSummary } from "./CiCheckSummary.tsx";

/**
 * Where a change is in a merge queue: being tested on top of the changes ahead of it, waiting for
 * a slot, being merged, merged, or out of the queue because a check failed.
 */
export type MergeQueueState = "testing" | "waiting" | "merging" | "merged" | "failed";

/** Each state's word, tone, and icon, for its mark at a row's end or a badge beside a title. */
export const MERGE_QUEUE_STATE_LOOKS: Readonly<
  Record<MergeQueueState, { label: string; tone: BadgeTone; icon: Icon }>
> = {
  testing: { label: "Testing", tone: "info", icon: SpinnerGapIcon },
  waiting: { label: "Waiting", tone: "neutral", icon: HourglassIcon },
  merging: { label: "Merging", tone: "positive", icon: GitMergeIcon },
  merged: { label: "Merged", tone: "positive", icon: CheckCircleIcon },
  failed: { label: "Failed", tone: "danger", icon: XCircleIcon },
};

/**
 * One change in a merge queue, as a `ListRow`: its place in line, then whose it is (`mark`, a face
 * or an agent's mark), what it changes, and where it came from, with its checks and its state's
 * icon at the end (its word in the tooltip). A failed change takes the shared `failed` row status
 * instead, since it needs someone. A change in the queue shows its place; one that's merged or
 * failed shows none.
 */
export function MergeQueueRow({
  position,
  state,
  mark,
  title,
  from,
  note,
  checks,
  time,
  href,
  actions,
  label,
}: {
  /** Its place in line, from 1 at the queue's head; left out once it's merged or failed. */
  position?: number | undefined;
  state: MergeQueueState;
  mark: ReactNode;
  title: ReactNode;
  /** Who queued it and from which thread or branch. */
  from: ReactNode;
  /** A second line: what it's tested with, or the check that failed. */
  note?: ReactNode | undefined;
  checks?: ReadonlyArray<{ readonly name: string; readonly state: CiCheckState }> | undefined;
  /** `RelativeTime` or `LiveFor`: since it joined, or when it merged or failed. */
  time?: ReactNode | undefined;
  href?: string | undefined;
  actions?: (() => ReadonlyArray<Action>) | undefined;
  /** What the change is, for its ⋯ button's name. */
  label?: string | undefined;
}) {
  const look = MERGE_QUEUE_STATE_LOOKS[state];
  return (
    <ListRow
      href={href}
      mark={
        <Group gap={8} wrap="nowrap" style={{ flex: "none" }}>
          <Text
            span
            size="sm"
            c="dimmed"
            ta="right"
            w={18}
            style={{ fontVariantNumeric: "tabular-nums" }}
            aria-label={position === undefined ? undefined : `Number ${String(position)} in line`}
          >
            {position ?? ""}
          </Text>
          {mark}
        </Group>
      }
      title={title}
      summary={from}
      extra={note}
      time={time}
      status={state === "failed" ? "failed" : undefined}
      end={
        <Group gap="sm" wrap="nowrap">
          {checks === undefined || checks.length === 0 ? null : (
            // Phones keep the state and the title; the checks are on the change's run.
            <Box visibleFrom="sm">
              <CiCheckSummary checks={checks} />
            </Box>
          )}
          {state === "failed" ? null : (
            <Tooltip label={look.label} openDelay={200}>
              <look.icon
                size={16}
                weight="bold"
                color={tintText(toneColor(look.tone))}
                role="img"
                aria-label={look.label}
                style={{ flex: "none" }}
              />
            </Tooltip>
          )}
        </Group>
      }
      actions={actions}
      label={label}
    />
  );
}
