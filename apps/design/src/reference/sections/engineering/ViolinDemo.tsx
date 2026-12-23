import { Violin } from "@graffiti/charts/violin/Violin.tsx";
import { GitDiffIcon } from "@phosphor-icons/react";

import { Entry, Variant } from "../../Reference.tsx";
import { LATEST, SEARCH, releaseGroups, routeGroups } from "./distributionData.ts";

const ROUTES = routeGroups(LATEST);
const SEARCH_RELEASES = releaseGroups(SEARCH);

/** The violin demo: every route in 4.14 against 4.13, and search across releases as rows. */
export function ViolinDemo() {
  return (
    <Entry
      name="Violin"
      from="@graffiti/charts/violin/Violin.tsx"
      wide
      purpose="Each group’s values as a density, mirrored into a violin with a slim box inside, so two modes (cache hits and misses) show where a box would hide them. Split, each violin compares two samples, before on the left and after on the right, with each half’s median solid and quartiles dashed. Hover a violin for its percentiles; the menu switches the layout, scale, boxes, comparison, and smoothing."
      props={[
        [
          "card",
          "its title, and its mark: a timer in teal unless given; or a label alone, for none",
        ],
        ["groups", "each group’s values, and `before` to compare"],
        ["split", "the two samples’ labels, ids, and colors"],
        ["initialOrientation", "“vertical” columns or “horizontal” rows"],
        ["initialScale", "“log” or “linear”"],
        ["format", "how a value reads; milliseconds by default"],
        ["selected", "the violin or half picked, with initialSelected and onSelect"],
        ["actions", "menu items for a violin or a half, beside the chart’s own"],
      ]}
    >
      <Variant label="every route in 4.14, split against 4.13">
        <Violin
          card={{
            title: "Latency by route, 4.13 against 4.14",
            icon: GitDiffIcon,
            color: "orange",
          }}
          groups={ROUTES}
          split={{
            before: { id: "release:4.13", label: "4.13", color: "blue" },
            after: { id: "release:4.14", label: "4.14", color: "orange" },
          }}
          height={260}
        />
      </Variant>
      <Variant label="search across releases, as rows">
        <Violin
          card={{ title: "Search latency by release" }}
          groups={SEARCH_RELEASES}
          initialOrientation="horizontal"
        />
      </Variant>
    </Entry>
  );
}
