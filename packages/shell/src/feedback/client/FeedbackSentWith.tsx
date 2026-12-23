import { ClockTime } from "@graffiti/ui/ClockTime";
import { RowSummary } from "@graffiti/ui/RowSummary";
import { ActionIcon, Button, Text, Tooltip, UnstyledButton } from "@mantine/core";
import {
  CaretDownIcon,
  ClockCounterClockwiseIcon,
  GitCommitIcon,
  LinkSimpleIcon,
  MonitorIcon,
  WarningIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import type { FeedbackContextPart } from "./draft.ts";
import { FeedbackDeviceFacts } from "./FeedbackDeviceFacts.tsx";
import { FeedbackPageTitle } from "./FeedbackPageTitle.tsx";
import { FeedbackPageTrail } from "./FeedbackPageTrail.tsx";
import type { FeedbackGathered } from "./send.ts";

import classes from "./Composer.module.css";

const LABELS: Record<FeedbackContextPart, { label: string; icon: Icon }> = {
  device: { label: "Device", icon: MonitorIcon },
  page: { label: "Page", icon: LinkSimpleIcon },
  trail: { label: "Before", icon: ClockCounterClockwiseIcon },
  errors: { label: "Errors", icon: WarningIcon },
  build: { label: "Build", icon: GitCommitIcon },
};

/** What went wrong, in one phrase: `Incidents and 2 more, 3 console errors`. */
function errorsText(first: string | undefined, count: number, consoleCount: number) {
  const failed = count > 1 ? `${first} and ${count - 1} more` : first;
  const logged = `${consoleCount} ${consoleCount === 1 ? "console error" : "console errors"}`;
  if (!failed) {
    return logged;
  }
  return consoleCount > 0 ? `${failed}, ${logged}` : failed;
}

/** Each part's one line, or null when there's nothing to send for it. */
function lines(gathered: FeedbackGathered): Array<[FeedbackContextPart, ReactNode]> {
  const errors = gathered.failures ?? [];
  const consoleCount = gathered.consoleErrors.length;
  const { build } = gathered;
  const demo = `demo mode ${gathered.demo ? "on" : "off"}`;
  const parts: Array<[FeedbackContextPart, ReactNode | null]> = [
    ["device", gathered.device?.summary ?? null],
    [
      "page",
      <>
        <FeedbackPageTitle title={gathered.page.title} />{" "}
        <Text span size="xs" c="dimmed">
          {gathered.page.path}
        </Text>
      </>,
    ],
    ["trail", gathered.trail.length > 0 ? <FeedbackPageTrail trail={gathered.trail} /> : null],
    [
      "errors",
      errors.length > 0 || consoleCount > 0 ? (
        <RowSummary
          id={errors[0]?.reference}
          text={errorsText(errors[0]?.where, errors.length, consoleCount)}
        />
      ) : null,
    ],
    [
      "build",
      <RowSummary
        key="build"
        id={build?.commit.slice(0, 7)}
        text={
          build && build.builtAt !== null ? (
            <>
              Built <ClockTime at={build.builtAt} /> with {demo}
            </>
          ) : (
            `With ${demo}`
          )
        }
      />,
    ],
  ];
  return parts.flatMap(([part, value]) => (value === null ? [] : [[part, value]]));
}

/**
 * Sent with it: what goes with the feedback besides what the sender wrote, one readable line
 * each, each removable and addable back. Device expands to every fact.
 */
export function FeedbackSentWith({
  gathered,
  removed,
  onToggle,
}: {
  gathered: FeedbackGathered;
  removed: ReadonlyArray<FeedbackContextPart>;
  onToggle: (part: FeedbackContextPart) => void;
}) {
  const [deviceOpen, setDeviceOpen] = useState(false);
  return (
    <div className={classes.details}>
      {lines(gathered).map(([part, value]) => {
        const { label, icon: PartIcon } = LABELS[part];
        const off = removed.includes(part);
        const name = label.toLowerCase();
        return (
          <div key={part}>
            <div className={classes.detail} data-removed={off || undefined}>
              <PartIcon size={14} color="var(--mantine-color-dimmed)" aria-hidden />
              <span className={classes.detailLabel}>{label}</span>
              {part === "device" && !off && gathered.device ? (
                <UnstyledButton
                  className={classes.deviceToggle}
                  onClick={() => setDeviceOpen(!deviceOpen)}
                  aria-expanded={deviceOpen}
                >
                  <span className={classes.detailValue}>{value}</span>
                  <CaretDownIcon
                    size={10}
                    style={{ flex: "none", transform: deviceOpen ? "rotate(180deg)" : undefined }}
                    aria-hidden
                  />
                </UnstyledButton>
              ) : (
                <span className={classes.detailValue}>{value}</span>
              )}
              {off ? (
                <Button size="compact-xs" variant="subtle" onClick={() => onToggle(part)}>
                  Add back
                </Button>
              ) : (
                <Tooltip label={`Don’t send ${part === "trail" ? "the pages before" : name}`}>
                  <ActionIcon
                    size="sm"
                    variant="subtle"
                    color="gray"
                    aria-label={`Remove ${part === "trail" ? "the pages before" : name}`}
                    onClick={() => onToggle(part)}
                  >
                    <XIcon size={12} />
                  </ActionIcon>
                </Tooltip>
              )}
            </div>
            {part === "device" && deviceOpen && !off && gathered.device && (
              <div className={classes.deviceFacts}>
                <FeedbackDeviceFacts device={gathered.device} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
