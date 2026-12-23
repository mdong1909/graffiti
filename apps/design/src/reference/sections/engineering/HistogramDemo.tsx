import { Histogram } from "@graffiti/charts/histogram/Histogram.tsx";
import type { HistogramSeries } from "@graffiti/charts/histogram/Histogram.tsx";
import { SegmentedControl, Stack } from "@mantine/core";
import { RobotIcon, TimerIcon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";

import { Entry, Variant, entryAnchor } from "../../Reference.tsx";
import {
  BEFORE_DEPLOY,
  REQUEST_EDGES,
  REQUEST_TICKS,
  REQUEST_WINDOWS,
  TURN_EDGES,
  TURN_SERIES,
  TURN_TICKS,
  requestCounts,
  requestTick,
  turnTick,
} from "./histogramData.ts";
import type { RequestWindow } from "./histogramData.ts";

const WINDOW_CHOICES = (
  ["six", "deploy", "incident"] as const satisfies ReadonlyArray<RequestWindow>
).map((key) => ({ value: key, label: REQUEST_WINDOWS[key].label }));

function RequestLatency() {
  const [window, setWindow] = useState<RequestWindow>("deploy");
  const counts = useMemo(() => requestCounts(REQUEST_WINDOWS[window].range), [window]);
  const before = useMemo(() => requestCounts(BEFORE_DEPLOY), []);
  const series: ReadonlyArray<HistogramSeries> = [
    { id: "ok", label: "Answered", color: "teal", counts: counts.ok },
    { id: "failed", label: "Failed", color: "red", counts: counts.failed },
  ];
  return (
    <Histogram
      card={{ title: "Threads API latency", icon: TimerIcon, color: "teal" }}
      control={
        <SegmentedControl
          size="xs"
          value={window}
          onChange={(next) => setWindow(next === "six" || next === "incident" ? next : "deploy")}
          data={WINDOW_CHOICES}
        />
      }
      edges={REQUEST_EDGES}
      series={series}
      compare={{
        label: "Before the deploy",
        counts: before.ok.map((count, index) => count + (before.failed[index] ?? 0)),
      }}
      noun="requests"
      ticks={REQUEST_TICKS}
      format={requestTick}
      showHref={() => `#${entryAnchor("LogViewer")}`}
    />
  );
}

/** The histogram demo: request latency with another stretch to compare, and a week of turns. */
export function HistogramDemo() {
  return (
    <Entry
      name="Histogram"
      from="@graffiti/charts/histogram/Histogram.tsx"
      purpose="How a set of durations or sizes spreads, in buckets on a log scale: series stacked with errors in red, p50, p90, and p99 marked, and another stretch drawn as a dashed outline at the same total. Click a bucket or drag across several to see their share, or widen the selection with Shift and the arrow keys; Esc clears it. Press Enter or right-click the selection to zoom to it, or right-click to show what’s in it, and the chart’s menu switches to a linear scale."
    >
      <Variant label="request latency during a deploy, compared with the hour before, and a week of turns">
        <Stack gap="var(--graffiti-section-gap)">
          <RequestLatency />
          <Histogram
            card={{ title: "Turns this week", icon: RobotIcon, color: "grape" }}
            edges={TURN_EDGES}
            series={TURN_SERIES}
            noun="turns"
            ticks={TURN_TICKS}
            format={turnTick}
            showHref={() => `#${entryAnchor("EventLanes")}`}
            height={180}
          />
        </Stack>
      </Variant>
    </Entry>
  );
}
