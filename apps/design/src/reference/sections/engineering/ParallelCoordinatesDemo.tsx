import { formatBytes, formatCount, formatElapsed } from "@graffiti/charts/core/format.ts";
import { ParallelCoordinates } from "@graffiti/charts/parallel-coordinates/ParallelCoordinates.tsx";
import type { SweepAxis } from "@graffiti/charts/parallel-coordinates/ParallelCoordinates.tsx";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ArrowClockwiseIcon, FlaskIcon, ListMagnifyingGlassIcon } from "@phosphor-icons/react";
import { useMemo } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { SMALL_SWEEP_RUNS, SWEEP_AXES, SWEEP_RUNS } from "./parameterSweepData.ts";

/** A run's own actions in its menu. */
function runActions() {
  return [
    {
      group: "open" as const,
      label: "Show its logs",
      icon: ListMagnifyingGlassIcon,
      href: "#entry-parallelcoordinates",
    },
    {
      group: "other" as const,
      label: "Run it again",
      icon: ArrowClockwiseIcon,
      href: "#entry-parallelcoordinates",
    },
  ];
}

/** The parallel coordinates demo, on a made-up key-value store's load test sweep. */
export function ParallelCoordinatesDemo() {
  const clock = useTimeClock();
  const axes = useMemo((): ReadonlyArray<SweepAxis> => {
    const numbers = numberFormats(clock.region);
    const formats = new Map<string, (value: number) => string>([
      ["threads", (value) => numbers.number(value)],
      ["batch", (value) => formatCount(value, clock.region)],
      ["cache", formatBytes],
      ["throughput", (value) => `${formatCount(value, clock.region)}/s`],
      ["p99", formatElapsed],
      ["memory", formatBytes],
    ]);
    return SWEEP_AXES.map((axis) => ({ ...axis, format: formats.get(axis.id) }));
  }, [clock.region]);
  return (
    <Entry
      name="ParallelCoordinates"
      from="@graffiti/charts/parallel-coordinates/ParallelCoordinates.tsx"
      wide
      purpose="Shows a parameter sweep as parallel coordinates: an axis per parameter and per result, and a line per run through its values, colored by a chosen result with the best runs strongest. Drag along any axis to keep only the runs inside that range, on as many axes as needed. Right-click an axis to color by it, move it, or clear its filter. Lines draw from columns of numbers on the overlay, so filtering never lays the chart out again and thousands of runs stay smooth."
      props={[
        [
          "axes",
          "Each parameter and result: log for orders of magnitude, categories for named values, better for which end is best",
        ],
        [
          "card",
          "Its title, and its mark: a network in violet unless given; or a label alone, for none",
        ],
        ["runs", "Each run’s value on every axis, by the axis’ ID"],
        ["initialColorBy", "The axis lines are colored by at first; the last result by default"],
        ["actions", "A run’s own actions, like opening its logs"],
        ["selected", "The run whose values show, by its ID, with initialSelected and onSelect"],
      ]}
    >
      <Variant label="3,000 load test runs">
        <ParallelCoordinates
          card={{ title: "Load test sweep", icon: FlaskIcon, color: "violet" }}
          axes={axes}
          runs={SWEEP_RUNS}
          initialColorBy="p99"
          actions={runActions}
        />
      </Variant>
      <Variant label="240 runs, colored by throughput">
        <ParallelCoordinates
          card={{ title: "Nightly sweep", icon: FlaskIcon, color: "teal" }}
          axes={axes}
          runs={SMALL_SWEEP_RUNS}
          initialColorBy="throughput"
          height={280}
        />
      </Variant>
    </Entry>
  );
}
