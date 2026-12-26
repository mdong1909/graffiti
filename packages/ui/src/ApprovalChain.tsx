import "@mantine/core/styles/Timeline.layer.css";
import { Group, Text, ThemeIcon, Timeline } from "@mantine/core";
import { ClockIcon, HourglassIcon, PaperPlaneTiltIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { QuotedNote } from "./QuotedNote.tsx";

import classes from "./ApprovalChain.module.css";

/**
 * Who proposed a change, who still has to approve it, and when it lapses, on Mantine's
 * Timeline, for a `RequestCard`'s `chain`. Only for a change more than one person signs off on,
 * like a two-admin setting: a request one person answers needs no chain.
 */
export function ApprovalChain({
  proposer,
  avatar,
  proposed,
  reason,
  pending,
  lapses,
}: {
  /** Who proposed it, as the app draws a person: "Rosa Diaz". */
  proposer: ReactNode;
  /** Their face, at 24px, as the first step's mark. Leave it out when `proposer` shows one. */
  avatar?: ReactNode | undefined;
  /** When, as a time mark at the line's end: "2h". */
  proposed: ReactNode;
  /** Their reason, as they wrote it. */
  reason?: string | undefined;
  /** Who still has to approve: "One more admin, anyone but Rosa. You can approve it." */
  pending: ReactNode;
  /** When it lapses unapproved: "Dec 21". */
  lapses?: ReactNode | undefined;
}) {
  return (
    <div className={classes.chain}>
      <span className={classes.label}>Approvals</span>
      <Timeline active={0} bulletSize={24} lineWidth={2} color="positive">
        <Timeline.Item
          bullet={
            avatar ?? (
              <ThemeIcon size={24} radius="xl" color="positive" aria-hidden>
                <PaperPlaneTiltIcon size={14} weight="bold" />
              </ThemeIcon>
            )
          }
          title={
            <Text size="sm" component="div" className={classes.who}>
              <Group justify="space-between" align="baseline" wrap="nowrap" gap="xs">
                <span>{proposer} proposed it</span>
                <Text span size="xs" c="dimmed" style={{ flex: "none" }}>
                  {proposed}
                </Text>
              </Group>
            </Text>
          }
        >
          {reason && (
            <div className={classes.reason}>
              <QuotedNote>{reason}</QuotedNote>
            </div>
          )}
        </Timeline.Item>
        <Timeline.Item
          bullet={
            <ThemeIcon size={24} radius="xl" variant="light" color="gray" aria-hidden>
              <HourglassIcon size={14} weight="bold" />
            </ThemeIcon>
          }
          title={<Text size="sm">{pending}</Text>}
        />
        {lapses && (
          <Timeline.Item
            bullet={
              <ThemeIcon size={24} radius="xl" variant="default" aria-hidden>
                <ClockIcon size={14} weight="bold" />
              </ThemeIcon>
            }
            title={
              <Text size="sm" c="dimmed">
                Lapses {lapses} if nobody approves it
              </Text>
            }
          />
        )}
      </Timeline>
    </div>
  );
}
