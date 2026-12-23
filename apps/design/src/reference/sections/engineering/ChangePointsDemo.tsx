import { ChangePoints } from "@graffiti/charts/change-points/ChangePoints.tsx";
import type { ChangePointSeries } from "@graffiti/charts/change-points/ChangePoints.tsx";
import { formatCount, formatElapsed } from "@graffiti/charts/core/format.ts";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ChartLineIcon, RocketLaunchIcon } from "@phosphor-icons/react";

import { Entry, Variant } from "../../Reference.tsx";
import {
  COLD_START,
  COMMITS,
  DECODE_LARGE,
  ROUTE_MATCHING,
  PARSE_JSON,
  PUSH_POP,
} from "./changePointsData.ts";

/** The change points demo, on a made-up engine's last 160 commits. */
export function ChangePointsDemo() {
  const clock = useTimeClock();
  const series: ReadonlyArray<ChangePointSeries> = [
    {
      id: "parse_json",
      label: "parser/parse_json/4096",
      runs: PARSE_JSON,
      format: formatElapsed,
      color: "grape",
    },
    {
      id: "match_params",
      label: "router/match_params/4096",
      runs: ROUTE_MATCHING,
      format: formatElapsed,
      color: "orange",
    },
    {
      id: "decode_large",
      label: "codec/decode_large",
      runs: DECODE_LARGE,
      format: formatElapsed,
      color: "teal",
    },
    {
      id: "push_pop",
      label: "queue/push_pop",
      runs: PUSH_POP,
      better: "higher",
      format: (value) => `${formatCount(value, clock.region)} ops/s`,
      color: "violet",
    },
  ];
  return (
    <Entry
      name="ChangePoints"
      from="@graffiti/charts/change-points/ChangePoints.tsx"
      wide
      purpose="Shows benchmarks across commits, a plot each on one commit axis: a line through each commit’s value over the spread of its runs, the level it held between changes, and a flag where a regression or an improvement starts, naming the commit and the size of the step. Change points come from a mean-shift test over a sliding window. Point at a commit to see it in every plot, ⌘-scroll or drag to zoom and pan them together, click a change’s chip to zoom to it, and right-click to copy or open a commit."
      props={[
        [
          "card",
          "Its title, and its mark: a line chart in grape unless given; or a label alone, for none",
        ],
        ["commits", "Each commit’s ID, title, author, and time, oldest first"],
        [
          "series",
          'Each benchmark’s runs per commit (null where it wasn’t measured), its unit, and better: "higher" for throughput',
        ],
        ["detection", "The window, threshold, and smallest step detectChangePoints uses"],
        ["commitHref", "Where a commit opens"],
        ["plotHeight", "Each plot’s whole height, the commits’ labels under the last one included"],
        [
          "selected",
          "The commit or change picked in every plot, with initialSelected and onSelect",
        ],
        ["actions", "Menu items for a commit or a change, beside the chart’s own"],
      ]}
    >
      <Variant label="four benchmarks over 160 commits">
        <ChangePoints
          card={{ title: "Benchmarks on main", icon: ChartLineIcon, color: "grape" }}
          commits={COMMITS}
          series={series}
          commitHref={() => "#entry-changepoints"}
        />
      </Variant>
      <Variant label="one noisy benchmark, with a wider window">
        <ChangePoints
          card={{ title: "Cold start", icon: RocketLaunchIcon, color: "orange" }}
          commits={COMMITS}
          series={[
            {
              id: "cold_start",
              label: "startup/cold_start",
              runs: COLD_START,
              format: formatElapsed,
              color: "orange",
            },
          ]}
          detection={{ window: 12 }}
          plotHeight={160}
        />
      </Variant>
    </Entry>
  );
}
