import { CorrelationMatrix } from "@graffiti/charts/correlation-matrix/CorrelationMatrix.tsx";
import type { CorrelationSample } from "@graffiti/charts/correlation-matrix/CorrelationMatrix.tsx";
import type { ScatterColoring } from "@graffiti/charts/scatter/Scatter.tsx";
import {
  ArrowSquareOutIcon,
  CalendarIcon,
  GitBranchIcon,
  GridNineIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { useMemo } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import {
  BUILD_TIMES,
  WEEK_TIMES,
  buildMetrics,
  duringIncident,
  ledgerMetrics,
  onWeekend,
} from "./correlationData.ts";

const COLOR_BY: ReadonlyArray<ScatterColoring<CorrelationSample>> = [
  {
    id: "incident",
    label: "Incident",
    icon: WarningIcon,
    groups: [
      { id: "normal", label: "Normal", color: "blue" },
      { id: "incident", label: "During an incident", color: "orange" },
    ],
    groupOf: (sample) => (duringIncident(sample.at) ? "incident" : "normal"),
  },
  {
    id: "day",
    label: "Day",
    icon: CalendarIcon,
    groups: [
      { id: "weekday", label: "Weekdays", color: "grape" },
      { id: "weekend", label: "Weekend", color: "teal" },
    ],
    groupOf: (sample) => (onWeekend(sample.at) ? "weekend" : "weekday"),
  },
];

function LedgerMatrix() {
  const metrics = useMemo(() => ledgerMetrics(), []);
  return (
    <CorrelationMatrix
      card={{ title: "Ledger API metrics", icon: GridNineIcon, color: "grape" }}
      metrics={metrics}
      times={WEEK_TIMES}
      initialOrder="cluster"
      colorBy={COLOR_BY}
      actions={(cell) => [
        {
          group: "open",
          label: "Open both on a dashboard",
          icon: ArrowSquareOutIcon,
          href: `#dashboard-${cell.x.id}-${cell.y.id}`,
        },
      ]}
    />
  );
}

function BuildMatrix() {
  const metrics = useMemo(() => buildMetrics(), []);
  return (
    <CorrelationMatrix
      card={{ title: "What makes builds slow", icon: GitBranchIcon, color: "violet" }}
      metrics={metrics}
      times={BUILD_TIMES}
      noun="build"
      initialTriangle="lower"
    />
  );
}

/** The correlation matrix demo, on made-up data. */
export function CorrelationMatrixDemo() {
  return (
    <Entry
      name="CorrelationMatrix"
      from="@graffiti/charts/correlation-matrix/CorrelationMatrix.tsx"
      wide
      purpose="Metrics against metrics, each cell colored from −1 in blue, where one falls as the other rises, to 1 in red, where they rise together, with its value. Its menu orders the metrics by clustering, so the ones that move together sit side by side, and shows only the lower triangle. Selecting a cell shows that pair’s samples as a scatter beside it, colored by the page’s own groups."
      props={[
        [
          "card",
          "Its title, and its mark: a grid in grape unless given; or a label alone, for none",
        ],
        ["metrics", "Each metric’s label, values, and how a value reads"],
        ["times", "When each sample was taken"],
        ["initialOrder", "Given or cluster, to start; the menu switches"],
        ["initialTriangle", "Full or lower, to start; the menu switches"],
        ["colorBy", "Ways to color the pair’s scatter"],
        ["selected", "The pair whose scatter shows, with initialSelected and onSelect"],
        [
          "actions",
          "Menu items for a pair, like opening both on a dashboard, beside the chart’s own",
        ],
      ]}
    >
      <Variant label="12 metrics sampled every five minutes for a week, ordered by clustering">
        <LedgerMatrix />
      </Variant>
      <Variant label="6 measures of 1,200 builds, as the lower triangle">
        <BuildMatrix />
      </Variant>
    </Entry>
  );
}
