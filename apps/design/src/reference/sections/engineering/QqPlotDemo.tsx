import { QqPlot } from "@graffiti/charts/qq-plot/QqPlot.tsx";
import { GitDiffIcon } from "@phosphor-icons/react";

import { Entry, Variant } from "../../Reference.tsx";
import { LATEST, SEARCH, routeGroups } from "./distributionData.ts";

const ROUTES = routeGroups(LATEST);
const AGAINST_FIT = ROUTES.filter((group) => group.id === "route:threads" || group.id === SEARCH);

/** The QQ plot demo: two routes against a log-normal fit, and every route against the release before. */
export function QqPlotDemo() {
  return (
    <Entry
      name="QqPlot"
      from="@graffiti/charts/qq-plot/QqPlot.tsx"
      wide
      purpose="Each group’s percentiles against what a normal or log-normal fit expects, or against its own sample from before, with the line where they’d agree. Points on the line are rings and points off it are dots, so a second mode bends the points into an S and a slow tail lifts them away from the line; under the plot, each group says where its tail leaves the line. Hover a point for its percentile, its value, and what was expected there. The menu picks what to compare with and the scale."
      props={[
        [
          "card",
          "its title, and its mark: a scatter in grape unless given; or a label alone, for none",
        ],
        ["groups", "each group’s id, label, values, and `before` to compare"],
        ["compare", "the `before` and `after` samples’ names"],
        ["initialComparison", "“normal”, “lognormal”, or “before”"],
        ["noun", "what one value is, “requests” by default"],
        ["format", "how a value reads; milliseconds by default"],
        ["selected", "the point picked, with initialSelected and onSelect"],
        ["actions", "menu items for a point, beside the chart’s own"],
      ]}
    >
      <Variant label="two routes in 4.14 against a log-normal fit">
        <QqPlot card={{ title: "Latency against a log-normal fit" }} groups={AGAINST_FIT} />
      </Variant>
      <Variant label="every route in 4.14 against 4.13">
        <QqPlot
          card={{ title: "4.14 against 4.13", icon: GitDiffIcon, color: "blue" }}
          groups={ROUTES}
          compare={{ before: "4.13", after: "4.14" }}
          initialComparison="before"
        />
      </Variant>
    </Entry>
  );
}
