import { ChartCard } from "@graffiti/charts/ChartCard.tsx";
import { colorByAction } from "@graffiti/charts/core/actions.ts";
import { EVERY_FLOW, Sankey } from "@graffiti/charts/sankey/Sankey.tsx";
import type {
  SankeyColorBy,
  SankeyFilter,
  SankeyValuesAs,
} from "@graffiti/charts/sankey/Sankey.tsx";
import type { Action } from "@graffiti/ui/actions";
import { Anchor } from "@mantine/core";
import {
  ArrowsCounterClockwiseIcon,
  CoinsIcon,
  FlagCheckeredIcon,
  HashIcon,
  LinkIcon,
  PercentIcon,
  SignInIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { REQUEST_FLOW, TOKEN_FLOW } from "./sankeyData.ts";
import type { SankeyFlow } from "./sankeyData.ts";

const COLOR_BY = [
  { value: "source" as const, label: "Source", icon: SignInIcon },
  { value: "outcome" as const, label: "Outcome", icon: FlagCheckeredIcon },
];

/** A sankey in its card, with its own ⋯ menu and what it has filtered out. */
function SankeyCard({
  title,
  icon,
  flow,
  height,
}: {
  title: string;
  icon: Icon;
  flow: SankeyFlow;
  height: number;
}) {
  const [colorBy, setColorBy] = useState<SankeyColorBy>("source");
  const [valuesAs, setValuesAs] = useState<SankeyValuesAs>("count");
  const [filter, setFilter] = useState<SankeyFilter>(EVERY_FLOW);
  const filtered = filter.only !== null || filter.hidden.length > 0;
  const reset = () => setFilter(EVERY_FLOW);
  const menu = (): ReadonlyArray<Action> => [
    ...(filtered
      ? [
          {
            group: "primary" as const,
            label: "Show every flow",
            icon: ArrowsCounterClockwiseIcon,
            onSelect: reset,
          },
        ]
      : []),
    valuesAs === "count"
      ? {
          group: "other",
          label: "Values as shares",
          icon: PercentIcon,
          onSelect: () => setValuesAs("share"),
        }
      : {
          group: "other",
          label: "Values as counts",
          icon: HashIcon,
          onSelect: () => setValuesAs("count"),
        },
    colorByAction(colorBy, COLOR_BY, setColorBy),
  ];
  return (
    <ChartCard title={title} icon={icon} color="teal" actions={menu}>
      <Sankey
        label={title}
        stages={flow.stages}
        paths={flow.paths}
        unit={flow.unit}
        height={height}
        colorBy={colorBy}
        valuesAs={valuesAs}
        filter={filter}
        onFilterChange={setFilter}
        chartActions={menu}
      />
      {filtered ? (
        <Anchor component="button" fz="xs" onClick={reset} style={{ alignSelf: "flex-start" }}>
          Show every flow
        </Anchor>
      ) : null}
    </ChartCard>
  );
}

/** The sankey demo, on made-up tokens and requests. */
export function SankeyDemo() {
  return (
    <Entry
      name="Sankey"
      from="@graffiti/charts/sankey/Sankey.tsx"
      purpose="How an amount flows through stages, with each band as wide as its share and nodes ordered so bands cross as little as possible. Hover or select a node or band to trace every flow through it end to end, use the arrow keys to move between nodes and along the bands between them, and right-click to show only that flow or hide it. On a phone it scrolls sideways with its stage headings."
      props={[
        [
          "card",
          "its title, and its mark: a flow in teal unless given; or a label alone, for none",
        ],
        ["stages", "each stage’s heading and nodes, left to right"],
        ["paths", "an amount through one node in each stage"],
        ["colorBy", "source, or the outcome each flow ends in"],
        ["filter", "with onFilterChange, offers Show only and Hide"],
        ["selected", "the node or band picked, with initialSelected and onSelect"],
        ["actions", "menu items for a node or a band, beside the chart’s own"],
      ]}
    >
      <Variant label="tokens, four stages">
        <SankeyCard
          title="Tokens this week, by where they went"
          icon={CoinsIcon}
          flow={TOKEN_FLOW}
          height={380}
        />
      </Variant>
      <Variant label="requests, three stages">
        <SankeyCard
          title="Requests through the Worker"
          icon={LinkIcon}
          flow={REQUEST_FLOW}
          height={240}
        />
      </Variant>
    </Entry>
  );
}
