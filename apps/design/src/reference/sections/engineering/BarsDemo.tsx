import { Bars } from "@graffiti/charts/bars/Bars.tsx";
import type { BarSeries } from "@graffiti/charts/bars/Bars.tsx";
import { formatCount, formatElapsed } from "@graffiti/charts/core/format.ts";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { SimpleGrid, Stack } from "@mantine/core";
import { ChatsCircleIcon, TimerIcon, WrenchIcon } from "@phosphor-icons/react";

import { Entry, Variant } from "../../Reference.tsx";

const TURN_DAYS = ["Dec 10", "Dec 11", "Dec 12", "Dec 13", "Dec 14", "Dec 15", "Dec 16"];

const TURNS: ReadonlyArray<BarSeries> = [
  {
    id: "claude",
    label: "Claude Code",
    color: { color: "grape" },
    values: [212, 248, 231, 96, 74, 266, 189],
  },
  {
    id: "codex",
    label: "Codex",
    color: { color: "orange" },
    values: [118, 131, 152, 41, 38, 170, 122],
  },
];

const PROJECTS = ["web", "hosts", "billing", "search", "docs"];

const TOOL_CALLS: ReadonlyArray<BarSeries> = [
  { id: "read", label: "Read", color: { color: "blue" }, values: [1840, 1210, 640, 920, 380] },
  { id: "edit", label: "Edit", color: { color: "grape" }, values: [720, 460, 210, 340, 160] },
  { id: "bash", label: "Commands", color: { color: "orange" }, values: [910, 1120, 260, 410, 90] },
  { id: "search", label: "Search", color: { color: "teal" }, values: [530, 300, 180, 460, 210] },
  { id: "web", label: "Web", color: { color: "violet" }, values: [120, 40, 60, 190, 240] },
];

const ROUTES = [
  "GET /threads/:thread",
  "POST /threads/:thread/turns",
  "GET /fate",
  "GET /hosts/:host/status",
  "POST /requests/:id/decide",
  "GET /usage",
  "GET /projects/:project/changes",
  "GET /team",
];

const ROUTE_P99: ReadonlyArray<BarSeries> = [
  {
    id: "p99",
    label: "p99",
    color: { color: "blue" },
    values: [612, 1480, 240, 890, 120, 330, 760, 410],
  },
];

/** The bars demo: grouped, stacked, and horizontal, on made-up data. */
export function BarsDemo() {
  const { region } = useTimeClock();
  const count = (value: number) => formatCount(value, region);
  return (
    <Entry
      name="Bars"
      from="@graffiti/charts/bars/Bars.tsx"
      purpose="Amounts compared across categories as one chart: grouped, stacked, or horizontal from its menu, sorted as given or by size, with values on the bars when asked. Click a legend entry to hide its series, or Alt-click to show only it; right-click a bar to show only its series or sort by it, and use the arrow keys to move between bars."
    >
      <Variant label="turns grouped by day, tool calls stacked by project, and the slowest routes as rows">
        <Stack gap="var(--graffiti-section-gap)">
          <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="var(--graffiti-section-gap)">
            <Bars
              card={{ title: "Turns by harness", icon: ChatsCircleIcon, color: "pink" }}
              categories={TURN_DAYS}
              series={TURNS}
              format={count}
              initialLayout="grouped"
            />
            <Bars
              card={{ title: "Tool calls by project", icon: WrenchIcon, color: "pink" }}
              categories={PROJECTS}
              series={TOOL_CALLS}
              format={count}
              initialLayout="stacked"
            />
          </SimpleGrid>
          <Bars
            card={{ title: "Slowest routes", icon: TimerIcon, color: "pink" }}
            categories={ROUTES}
            series={ROUTE_P99}
            format={formatElapsed}
            initialLayout="horizontal"
          />
        </Stack>
      </Variant>
    </Entry>
  );
}
