/// <reference types="fbtee/ReactTypes.d.ts" />

import type { PartRetry } from "@graffiti/client/errors/usePartRetry.ts";
import { ActionIcon, Center, Tooltip } from "@mantine/core";
import { ArrowClockwiseIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import { useState } from "react";
import type { ReactNode } from "react";

import { AvatarBadge } from "./AvatarBadge.tsx";
import { ListRow } from "./ListRow.tsx";
import { RelativeTime } from "./RelativeTime.tsx";
import { useNow } from "./TimeProvider.tsx";

/**
 * Where a section's rows go when the service they come from didn't answer: one row, washed in the
 * warning color, with the service's mark and a warning badge, "{Service} is down", Offline, when
 * it last tried, and Retry. `retry` (`usePartRetry`) asks again for this section alone, by itself
 * and on Retry. Put it in the section's own card, in place of the rows, or first in a list that
 * still has rows from other services; at either end of a list it runs to the card's edges. One row
 * per service that's down.
 *
 * Where no heading over the row says what's missing, `missing` does: "Silences didn’t load", with
 * "Karma is down" under it in place of Offline. Leave `service` out when the service isn't what
 * failed, and nothing says it's down. For a read that throws, `PagePart` (`@graffiti/shell/PagePart.tsx`)
 * draws this row itself.
 *
 * ```tsx
 * <UnreachableServiceRow mark={<ServiceMark service="jira" />} service="Jira" retry={usePartRetry(refetch)} />
 * ```
 */
export function UnreachableServiceRow({
  mark,
  service,
  missing,
  triedAt,
  retry: { retry, retrying, tried, every },
}: {
  /** The service's own mark at 28px, like its logo on a tint of its color. A warning, by default. */
  mark?: ReactNode | undefined;
  /** When the answer that failed was asked for. When the row first showed, by default. */
  triedAt?: number | undefined;
  retry: PartRetry;
} & (
  | {
      /** The name of the service that's down, as people know it: "Changelog". */
      service: string;
      /** What the row stands in for, a plural, where no heading says: "Silences". */
      missing?: string | undefined;
    }
  | { service?: undefined; missing: string }
)) {
  // The page's minute as the row first draws, the same on the server and in the browser.
  const [firstSeen] = useState(useNow());

  const title = missing
    ? fbs(
        [fbs.param("things", missing), " didn’t load"],
        "A row where some things go, naming them (Silences, Ongoing incidents), saying they couldn't be read",
      )
    : fbs(
        [fbs.param("service", service ?? ""), " is down"],
        "A row where a section's content goes, saying the service it comes from didn't answer",
      );
  const retryLabel = fbs("Retry", "Button on a row saying a service is down, asking it again");
  return (
    <ListRow
      tint="yellow"
      mark={
        mark === undefined ? (
          <Center w={28} h={28}>
            <WarningCircleIcon
              size={20}
              weight="fill"
              style={{ color: "var(--mantine-color-yellow-6)" }}
            />
          </Center>
        ) : (
          <AvatarBadge
            avatar={28}
            kind="logo"
            badge={
              <WarningCircleIcon weight="fill" style={{ color: "var(--mantine-color-yellow-6)" }} />
            }
          >
            {mark}
          </AvatarBadge>
        )
      }
      title={title}
      summary={
        retrying ? (
          <fbt desc="A down service's row while it's asking the service again">Retrying…</fbt>
        ) : (
          retrySummary(missing ? service : undefined, every)
        )
      }
      time={
        <RelativeTime
          at={tried ?? triedAt ?? firstSeen ?? undefined}
          verb={fbs("Tried", "Verb before when a down service was last asked")}
        />
      }
      status={missing ? undefined : "offline"}
      end={
        <Tooltip label={retryLabel}>
          <ActionIcon
            variant="default"
            size="md"
            loading={retrying}
            aria-label={retryLabel}
            onClick={() => void retry()}
          >
            <ArrowClockwiseIcon size={14} />
          </ActionIcon>
        </Tooltip>
      }
      label={title}
    />
  );
}

/** Which service is down, where the row's title doesn't say, and how often the row asks it again. */
function retrySummary(down: string | undefined, every: number | null): string | null {
  const minutes = every === null ? null : every / 60_000;
  const often =
    minutes === null
      ? null
      : minutes === 1
        ? fbs(
            "Retrying every minute",
            "Under a row saying something didn't load: it asks again by itself",
          )
        : fbs(
            ["Retrying every ", fbs.param("minutes", minutes), " minutes"],
            "Under a row saying something didn't load: it asks again by itself, 2 or more minutes apart",
          );
  const isDown =
    down === undefined
      ? null
      : fbs(
          [fbs.param("service", down), " is down"],
          "Under a row saying some things didn't load: the service they come from didn't answer",
        );
  return [isDown, often].filter((line) => line !== null).join(". ") || null;
}
