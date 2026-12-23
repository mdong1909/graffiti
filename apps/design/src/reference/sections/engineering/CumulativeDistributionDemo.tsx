import { CumulativeDistribution } from "@graffiti/charts/cdf/CumulativeDistribution.tsx";
import { GitBranchIcon } from "@phosphor-icons/react";

import { Entry, Variant } from "../../Reference.tsx";
import { LATEST, SEARCH, releaseGroups, routeGroups } from "./distributionData.ts";

const ROUTES = routeGroups(LATEST);
const SEARCH_RELEASES = releaseGroups(SEARCH);

/** The CDF demo: search across releases, and every route's tail in the latest release. */
export function CumulativeDistributionDemo() {
  return (
    <Entry
      name="CumulativeDistribution"
      from="@graffiti/charts/cdf/CumulativeDistribution.tsx"
      wide
      purpose="Each series’ share of requests at or under every value, on a log axis, with p50, p90, p99, and p99.9 marked on each curve. Hover anywhere to read every series at that value, as “92.4% of requests under 240 ms”, or a dot for that percentile in each. The menu switches to the tail (1 − CDF on a log scale), where the nines spread out. The table under it lists each series’ percentiles; click a name to hide its curve, or Alt-click to show only it."
      props={[
        [
          "card",
          "its title, and its mark: a rising line in teal unless given; or a label alone, for none",
        ],
        ["series", "one curve each, with its id, label, values, and color"],
        ["initialView", "“cdf” or “tail”"],
        ["noun", "what one value is, “requests” by default"],
        ["format", "how a value reads; milliseconds by default"],
        ["height", "the plot’s height, 240 by default"],
        ["selected", "the reading, dot, or curve picked, with initialSelected and onSelect"],
        ["actions", "menu items for a reading or a dot, beside the chart’s own"],
      ]}
    >
      <Variant label="search across releases">
        <CumulativeDistribution
          card={{ title: "Search latency by release", icon: GitBranchIcon, color: "orange" }}
          series={SEARCH_RELEASES}
        />
      </Variant>
      <Variant label="every route in 4.14, the tail">
        <CumulativeDistribution
          card={{ title: "Slowest requests by route" }}
          series={ROUTES}
          initialView="tail"
        />
      </Variant>
    </Entry>
  );
}
