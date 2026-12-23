import { BeforeAfter } from "@graffiti/charts/before-after/BeforeAfter.tsx";
import { formatCount } from "@graffiti/charts/core/format.ts";
import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ChartLineIcon, CodeIcon, GitPullRequestIcon } from "@phosphor-icons/react";
import { useMemo } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { BRANCH_BENCHMARKS, CODEC_BENCHMARKS } from "./beforeAfterData.ts";
import type { DemoBenchmark } from "./beforeAfterData.ts";

/** A benchmark's own links in its menu. */
function actions(benchmark: DemoBenchmark) {
  return [
    {
      group: "open" as const,
      label: "Show its history",
      icon: ChartLineIcon,
      href: `#ChangePoints`,
    },
    {
      group: "open" as const,
      label: "Open its source",
      icon: CodeIcon,
      href: permalinkHref(benchmark.suite),
    },
  ];
}

/** The before-and-after demo, on a made-up engine's microbenchmarks. */
export function BeforeAfterDemo() {
  const { region } = useTimeClock();
  // Throughput benchmarks read in their own unit; the rest are times, the chart's default.
  const [branch, codec] = useMemo(() => {
    const withUnit = (benchmark: DemoBenchmark): DemoBenchmark =>
      benchmark.unit === "ops"
        ? { ...benchmark, format: (value) => `${formatCount(value, region)} ops/s` }
        : benchmark;
    return [BRANCH_BENCHMARKS.map(withUnit), CODEC_BENCHMARKS.map(withUnit)];
  }, [region]);
  return (
    <Entry
      name="BeforeAfter"
      from="@graffiti/charts/before-after/BeforeAfter.tsx"
      wide
      purpose="Shows every benchmark’s change between two runs as a dot on its 95% interval, on one axis centered on no change, so a halving and a doubling sit the same distance from the middle. Rows group by suite, with what changed first: slower, then faster, each biggest first, then no change. A row whose interval crosses no change reads as no change. Rows are virtualized, so hundreds stay quick. Click a row or press Space for its samples, toggle verdicts from the legend, and right-click to sort, ungroup, or copy."
      props={[
        [
          "benchmarks",
          'Each benchmark’s suite and every sample from both runs; better: "higher" for throughput',
        ],
        ["runs", "What the two runs are called: main and this branch"],
        [
          "card",
          "Its title, and its mark: a gauge in blue unless given; or a label alone, for none",
        ],
        ["format", "How a sample reads, times by default; a benchmark’s own format wins"],
        ["actions", "A benchmark’s own actions, like opening its history"],
        ["selected", "The benchmark whose samples show, with initialSelected and onSelect"],
        ["maxHeight", "The tallest the axis, rows, and legend grow before the rows scroll"],
      ]}
    >
      <Variant label="264 benchmarks in 12 suites">
        <BeforeAfter
          card={{ title: "fast-paths against main" }}
          benchmarks={branch}
          runs={{ before: "main", after: "fast-paths" }}
          actions={actions}
        />
      </Variant>
      <Variant label="one suite on a pull request">
        <BeforeAfter
          card={{
            title: "Pull request 4127: Inline varint decoding",
            icon: GitPullRequestIcon,
            color: "grape",
          }}
          benchmarks={codec}
          runs={{ before: "main", after: "pr-4127" }}
          maxHeight={440}
        />
      </Variant>
    </Entry>
  );
}
