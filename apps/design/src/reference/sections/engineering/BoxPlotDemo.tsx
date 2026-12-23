import { BoxPlot } from "@graffiti/charts/box-plot/BoxPlot.tsx";
import { GitBranchIcon } from "@phosphor-icons/react";

import { Entry, Variant } from "../../Reference.tsx";
import { LATEST, SEARCH, releaseGroups, routeGroups } from "./distributionData.ts";

const ROUTES = routeGroups(LATEST);
const SEARCH_RELEASES = releaseGroups(SEARCH);

/** The box plot demo: every route in the latest release, and search across releases. */
export function BoxPlotDemo() {
  return (
    <Entry
      name="BoxPlot"
      from="@graffiti/charts/box-plot/BoxPlot.tsx"
      wide
      purpose="A box per group: the middle half of its values as the box, the median across it, whiskers out to the last values within 1.5 IQR, and the rest as dots. Hover a box for its five numbers and count, or an outlier for its percentile; click one to keep it lit here and in linked charts. The menu lays the boxes out as rows or columns, switches between log and linear scales, hides outliers, and sorts by median."
      props={[
        [
          "card",
          "its title, and its mark: a timer in teal unless given; or a label alone, for none",
        ],
        ["groups", "each group’s id, label, values, and color"],
        ["noun", "what one value is, “requests” by default"],
        ["format", "how a value reads; milliseconds by default"],
        ["initialScale", "“log” or “linear”"],
        ["initialOrientation", "“horizontal” rows or “vertical” columns"],
        ["showHref", "where a box’s menu shows its requests"],
        ["selected", "the box or outlier picked, with initialSelected and onSelect"],
        ["actions", "menu items for a box or an outlier, beside the chart’s own"],
      ]}
    >
      <Variant label="latency by route in 4.14, as rows on a log scale">
        <BoxPlot
          card={{ title: "Latency by route" }}
          groups={ROUTES}
          showHref={(group) => `#requests-${group.id}`}
        />
      </Variant>
      <Variant label="search across releases, as columns">
        <BoxPlot
          card={{ title: "Search latency by release", icon: GitBranchIcon, color: "orange" }}
          groups={SEARCH_RELEASES}
          initialOrientation="vertical"
          height={220}
        />
      </Variant>
    </Entry>
  );
}
