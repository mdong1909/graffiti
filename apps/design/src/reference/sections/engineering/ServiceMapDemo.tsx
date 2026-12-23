import { ServiceMap } from "@graffiti/charts/service-map/ServiceMap.tsx";
import { ArrowSquareOutIcon, PathIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { MAP_EDGES, MAP_NODES } from "./serviceMapData.ts";

/** The service map demo, on made-up data. */
export function ServiceMapDemo() {
  const [selected, setSelected] = useState<string | null>("relay");
  return (
    <Entry
      name="ServiceMap"
      from="@graffiti/charts/service-map/ServiceMap.tsx"
      purpose="What calls what across a system, left to right in the order calls go, with each call’s rate as an edge’s width and its errors as its color. Point at a service to light what it calls and what calls it, and select one to list them below. ⌘-scroll or pinch to zoom, drag to pan, and right-click for what colors and widths mean or to show one service’s dependencies only."
      props={[
        [
          "card",
          "Its title, and its mark: a graph in cyan unless given, whose color tints healthy services",
        ],
        ["nodes", "Each service with its place on the grid: column and row"],
        ["actions", "A service’s own actions, like showing its traces"],
        [
          "selected",
          "The selected service, when the page keeps it, or initialSelected to start on one",
        ],
      ]}
      wide
    >
      <Variant label="an agent app, with its host relay selected">
        <ServiceMap
          card={{ title: "Agent app, last 15 minutes" }}
          nodes={MAP_NODES}
          edges={MAP_EDGES}
          selected={selected}
          onSelect={(node) => setSelected(node?.id ?? null)}
          actions={(node) => [
            {
              group: "primary",
              label: "Show its traces",
              icon: PathIcon,
              href: "/ui/engineering-charts#entry-tracewaterfall",
            },
            {
              group: "open",
              label: "Open its page",
              icon: ArrowSquareOutIcon,
              href: `/services/agent-app-${node.id}`,
            },
          ]}
        />
      </Variant>
    </Entry>
  );
}
