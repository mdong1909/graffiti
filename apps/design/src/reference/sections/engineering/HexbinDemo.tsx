import { BYTE_TICKS, ELAPSED_TICKS } from "@graffiti/charts/core/axes.ts";
import { formatBytes, formatElapsed } from "@graffiti/charts/core/format.ts";
import { Hexbin } from "@graffiti/charts/hexbin/Hexbin.tsx";
import { GitBranchIcon, HexagonIcon, ListMagnifyingGlassIcon } from "@phosphor-icons/react";
import { useMemo } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { ciJobs, fileRequests } from "./hexbinData.ts";

function RequestHexbin() {
  const points = useMemo(() => fileRequests(), []);
  return (
    <Hexbin
      card={{ title: "Files API requests by size and latency", icon: HexagonIcon, color: "plum" }}
      points={points}
      x={{ label: "Size", scale: "log", format: formatBytes, ticks: BYTE_TICKS }}
      y={{ label: "Latency", scale: "log", format: formatElapsed, ticks: ELAPSED_TICKS }}
      noun="request"
      actions={(bin) => [
        {
          group: "open",
          label: "Show these requests",
          icon: ListMagnifyingGlassIcon,
          href: `#requests-${Math.round(bin.y[0])}-${Math.round(bin.y[1])}`,
        },
      ]}
      regionLink={(region) => ({
        label: "Show these requests",
        href: `#requests-${Math.round(region.y[0])}-${Math.round(region.y[1])}`,
      })}
    />
  );
}

const minutes = (value: number) => `${Number(value.toFixed(1))} min`;

function JobContours() {
  const points = useMemo(() => ciJobs(), []);
  return (
    <Hexbin
      card={{ title: "CI jobs by run time and queue time", icon: GitBranchIcon, color: "violet" }}
      points={points}
      x={{ label: "Running", format: minutes, min: 0 }}
      y={{ label: "Queued", format: minutes, min: 0 }}
      noun="job"
      height={282}
      initialShow="contours"
    />
  );
}

/** The hexbin demo, on made-up data. */
export function HexbinDemo() {
  return (
    <Entry
      name="Hexbin"
      from="@graffiti/charts/hexbin/Hexbin.tsx"
      wide
      purpose="A scatter too dense for dots, a million points and more, binned into hexagons colored by how many each holds, or drawn as density contours from the menu. Zooming bins again at a finer level of detail, so hexagons keep their size and show more structure. Hover a hexagon for its count and range, and drag a box to count what’s inside it."
      props={[
        [
          "card",
          "Its title, and its mark: a hexagon in plum unless given; or a label alone, for none",
        ],
        ["points", "Two columns of values, typed arrays for a million points"],
        ["x, y", "Each axis’ label, linear or log scale, format, and the lowest value it can take"],
        ["initialShow", "Hexagons or contours, to start; the menu switches"],
        ["initialLogColor", "Whether counts color on a log scale, to start; the menu switches"],
        ["radius", "A hexagon’s radius in pixels"],
        ["height", "The whole chart, its axis labels included"],
        ["selected", "The hexagon picked, with initialSelected and onSelect"],
        ["actions", "Menu items for a hexagon, beside the chart’s own"],
        ["regionLink", "Where a brushed region’s points open together"],
      ]}
    >
      <Variant label="1,000,000 requests on log axes; ⌘-scroll to zoom">
        <RequestHexbin />
      </Variant>
      <Variant label="150,000 CI jobs as density contours">
        <JobContours />
      </Variant>
    </Entry>
  );
}
