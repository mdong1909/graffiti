import { Scatter } from "@graffiti/charts/scatter/Scatter.tsx";
import type { ScatterColoring } from "@graffiti/charts/scatter/Scatter.tsx";
import { ChartScatterIcon, GlobeIcon, PathIcon, TreeStructureIcon } from "@phosphor-icons/react";
import { useMemo } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { SIX_HOURS } from "./percentileBandsData.ts";
import { demoRequests, ROUTES, SERVICES } from "./scatterData.ts";
import type { DemoRequest } from "./scatterData.ts";

const COLOR_BY: ReadonlyArray<ScatterColoring<DemoRequest>> = [
  {
    id: "route",
    label: "Route",
    icon: GlobeIcon,
    groups: ROUTES.map((route, index) => ({
      id: route,
      label: route,
      color: (["grape", "orange", "blue", "teal", "violet"] as const)[index] ?? "gray",
    })),
    groupOf: (request) => request.name,
  },
  {
    id: "service",
    label: "Service",
    icon: TreeStructureIcon,
    groups: SERVICES.map((service, index) => ({
      id: service,
      label: service,
      color: (["grape", "orange", "blue"] as const)[index] ?? "gray",
    })),
    groupOf: (request) => request.service,
  },
];

function RequestScatter() {
  const requests = useMemo(() => demoRequests(), []);
  return (
    <Scatter<DemoRequest>
      card={{ title: "Requests by duration", icon: ChartScatterIcon, color: "violet" }}
      events={requests}
      range={SIX_HOURS}
      colorBy={COLOR_BY}
      actions={(request) => [
        { group: "primary", label: "Open its trace", icon: PathIcon, href: `#trace-${request.id}` },
      ]}
      regionLink={(picked) => ({ label: "Show these traces", href: `#traces-${picked.length}` })}
    />
  );
}

/** The scatter demo, on made-up data. */
export function ScatterDemo() {
  return (
    <Entry
      name="Scatter"
      from="@graffiti/charts/scatter/Scatter.tsx"
      wide
      purpose="One dot per request, command, or job: how long it took against when it ran or how big its response was, colored by route, service, or status. Drag a box to select a cluster and open its traces together; click a legend entry to hide it, or Alt-click to show only it."
    >
      <Variant label="2,400 requests over six hours">
        <RequestScatter />
      </Variant>
    </Entry>
  );
}
