import { formatCount } from "@graffiti/charts/core/format.ts";
import { TimeSync } from "@graffiti/charts/core/time.tsx";
import { LinesAndAreas } from "@graffiti/charts/lines-and-areas/LinesAndAreas.tsx";
import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Stack } from "@mantine/core";
import { CoinsIcon, GlobeIcon } from "@phosphor-icons/react";
import { useMemo } from "react";

import { Entry, Variant, entryAnchor } from "../../Reference.tsx";
import {
  SERVICE_EVENTS,
  MINUTE,
  SIX_HOURS,
  TOKEN_NOTES,
  requestsByStatus,
  tokensByKind,
} from "./linesAndAreasData.ts";

/** The lines and areas demo: two charts on one time axis, on made-up data. */
export function LinesAndAreasDemo() {
  const requests = useMemo(() => requestsByStatus(), []);
  const tokens = useMemo(() => tokensByKind(), []);
  const { region } = useTimeClock();
  const count = (value: number) => formatCount(value, region);
  return (
    <Entry
      name="LinesAndAreas"
      from="@graffiti/charts/lines-and-areas/LinesAndAreas.tsx"
      purpose="Series over time as lines or areas, stacked or overlaid, with deploys and other events marked where they happened and notes along the top. Click a legend entry to hide its series, or Alt-click to show only it; the menu switches stacking and shape. The y axis fits what’s in view as you zoom, and inside a TimeSync it shares its time, cursor, and zoom with the charts around it."
    >
      <Variant label="requests stacked by status, and tokens overlaid as lines, on one time axis">
        <TimeSync full={SIX_HOURS}>
          <Stack gap="var(--graffiti-section-gap)">
            <LinesAndAreas
              card={{ title: "Requests by status", icon: GlobeIcon, color: "blue" }}
              start={SIX_HOURS.from}
              step={MINUTE}
              series={requests}
              format={(value) => `${count(value)}/s`}
              unit="requests a second"
              markers={SERVICE_EVENTS.filter((event) => event.kind !== "alert")}
              actions={(datum) =>
                datum.kind === "marker"
                  ? [
                      {
                        group: "open",
                        label: "Show the deploy",
                        icon: GlobeIcon,
                        href: permalinkHref(entryAnchor("EventLanes")),
                      },
                    ]
                  : []
              }
            />
            <LinesAndAreas
              card={{ title: "Tokens by kind", icon: CoinsIcon, color: "blue" }}
              start={SIX_HOURS.from}
              step={5 * MINUTE}
              series={tokens}
              format={count}
              unit="tokens every five minutes"
              notes={TOKEN_NOTES}
              initialMode="overlaid"
              initialShape="line"
            />
          </Stack>
        </TimeSync>
      </Variant>
    </Entry>
  );
}
