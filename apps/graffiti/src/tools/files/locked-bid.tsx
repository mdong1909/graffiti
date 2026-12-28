import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Notice } from "@graffiti/ui/Notice";
import { SidePanelContent } from "@graffiti/ui/SidePanel";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Stack } from "@mantine/core";
import { LockSimpleIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { toHref } from "../../client/url/href";
import { formatTenderPath } from "../tenders/paths";
import { formatZonedTime } from "../tenders/zoned-time";

/** In place of a bid's PDF until its tender closes. */
export const LockedBid = ({ until, tenderId }: { until: string; tenderId: string | null }) => {
  const { timeZone } = useTimeClock();

  return (
    <SidePanelContent>
      <Stack gap="md" align="flex-start">
        <Notice tone="info" icon={LockSimpleIcon}>
          This bid is encrypted. Nobody here can open it until the tender closes on{" "}
          {formatZonedTime(new Date(until), timeZone)}.
        </Notice>
        {tenderId !== null && (
          <Button component={Link} href={toHref(formatTenderPath(tenderId))} variant="default">
            Open tender
          </Button>
        )}
      </Stack>
    </SidePanelContent>
  );
};

/** On a locked bid's tile: the day it opens, without the year, which its details have. */
export const useOpeningDay = (lockedUntil: string | null) => {
  const { timeZone } = useTimeClock();

  return (
    lockedUntil && formatDate(new Date(lockedUntil), { month: "short", day: "numeric", timeZone })
  );
};
