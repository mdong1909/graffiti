import { TimeSync } from "@graffiti/charts/core/time.tsx";
import { PercentileBands } from "@graffiti/charts/percentile-bands/PercentileBands.tsx";
import type { PercentileMarker } from "@graffiti/charts/percentile-bands/PercentileBands.tsx";
import { ChartLineIcon } from "@phosphor-icons/react";

import { Entry, Variant } from "../../Reference.tsx";
import { LATENCY_EVENTS, LATENCY_SAMPLES, SIX_HOURS } from "./percentileBandsData.ts";

const MARKER_LOOK = {
  deploy: { kind: "Deploys", color: "blue" },
  rollback: { kind: "Rollbacks", color: "orange" },
} as const satisfies Record<string, Pick<PercentileMarker, "kind" | "color">>;

const MARKERS: ReadonlyArray<PercentileMarker> = LATENCY_EVENTS.flatMap(
  (event): Array<PercentileMarker> =>
    event.kind === "incident"
      ? []
      : [{ id: event.id, at: event.at, title: event.title, ...MARKER_LOOK[event.kind] }],
);

/** The percentile bands demo, on made-up data. */
export function PercentileBandsDemo() {
  return (
    <Entry
      name="PercentileBands"
      from="@graffiti/charts/percentile-bands/PercentileBands.tsx"
      wide
      purpose="Latency as p50, p90, and p99 lines over a band from the median to the tail, on a log scale, with deploys and rollbacks marked. A change that slows the slowest requests shows even when the median holds. Hover for a minute’s three values, click to pick it in linked charts, and ⌘-scroll to zoom."
    >
      <Variant label="six hours, in a card">
        <PercentileBands
          samples={LATENCY_SAMPLES}
          range={SIX_HOURS}
          markers={MARKERS}
          card={{ title: "Threads API latency", icon: ChartLineIcon, color: "grape" }}
        />
      </Variant>
      <Variant label="under a shared time axis">
        <TimeSync full={SIX_HOURS}>
          <PercentileBands
            label="Threads API latency"
            samples={LATENCY_SAMPLES}
            range={SIX_HOURS}
            markers={MARKERS}
            height={150}
          />
        </TimeSync>
      </Variant>
    </Entry>
  );
}
