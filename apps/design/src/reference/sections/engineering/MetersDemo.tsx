import { Meters } from "@graffiti/charts/meters/Meters.tsx";
import type { Meter } from "@graffiti/charts/meters/Meters.tsx";
import { useNow } from "@graffiti/ui/TimeProvider";
import { SimpleGrid } from "@mantine/core";
import { ChartLineUpIcon, ChartPieSliceIcon, GaugeIcon, StackIcon } from "@phosphor-icons/react";

import { Entry, Variant } from "../../Reference.tsx";

/** Before the page knows the time: 3 PM UTC on December 16, 2026. */
const RENDERED = Date.UTC(2026, 11, 16, 15, 0);
const HOUR = 3_600_000;

const percent = (value: number) => `${value}%`;

/** Tokens, short: 6.2K, 92.7K. */
const tokens = (value: number) => (value >= 1000 ? `${(value / 1000).toFixed(1)}K` : String(value));

function limits(now: number): ReadonlyArray<Meter> {
  return [
    {
      kind: "limit",
      id: "five-hour",
      name: "5-hour window",
      used: 62,
      limit: 100,
      pace: 0.48,
      resetsAt: now + HOUR + 40 * 60_000,
      format: percent,
    },
    {
      kind: "limit",
      id: "weekly",
      name: "Weekly",
      used: 71,
      limit: 100,
      pace: 0.64,
      resetsAt: now + 3 * 24 * HOUR,
      format: percent,
    },
    {
      kind: "limit",
      id: "weekly-largest",
      name: "Weekly, largest model",
      used: 93,
      limit: 100,
      pace: 0.64,
      resetsAt: now + 3 * 24 * HOUR,
      format: percent,
    },
  ];
}

const CONTEXT: Meter = {
  kind: "parts",
  id: "context",
  name: "This thread",
  limit: 200_000,
  format: tokens,
  parts: [
    { id: "system", label: "System prompt", value: 6200, color: "violet" },
    { id: "tools", label: "Tools", value: 18_400, color: "blue" },
    { id: "memory", label: "Memory files", value: 4100, color: "teal" },
    { id: "messages", label: "Messages", value: 92_700, color: "grape" },
  ],
};

const RINGS: ReadonlyArray<Meter> = [
  { ...CONTEXT, name: "Context" },
  { kind: "limit", id: "five-hour", name: "5-hour window", used: 62, limit: 100, pace: 0.48 },
  { kind: "limit", id: "weekly", name: "Weekly", used: 71, limit: 100, pace: 0.64 },
  { kind: "limit", id: "largest", name: "Largest model", used: 93, limit: 100, pace: 0.64 },
];

const history = () => [
  { group: "primary" as const, label: "Show its history", icon: ChartLineUpIcon, href: "#history" },
];

/** The meters demo, on made-up data. */
export function MetersDemo() {
  const now = useNow() ?? RENDERED;
  return (
    <Entry
      name="Meters"
      from="@graffiti/charts/meters/Meters.tsx"
      wide
      purpose="How much of something is used against its limit and the pace it should keep. A line marks where it nears the limit and where even use would be by now, segments show the parts of a limit like a context window, and small rings fit on tiles. The fill turns amber ahead of pace or from 75%, and red from 90%."
    >
      <Variant label="rows, in cards">
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="var(--graffiti-section-gap)">
          <Meters
            meters={limits(now)}
            card={{ title: "Usage limits", icon: GaugeIcon, color: "plum" }}
            actions={history}
          />
          <Meters
            meters={[CONTEXT]}
            initialShow="amount"
            card={{ title: "Context window", icon: StackIcon, color: "plum" }}
            actions={history}
          />
        </SimpleGrid>
      </Variant>
      <Variant label="rings, for tiles">
        <Meters
          meters={RINGS}
          as="rings"
          card={{ title: "On tiles", icon: ChartPieSliceIcon, color: "plum" }}
        />
      </Variant>
    </Entry>
  );
}
