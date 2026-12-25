import { toneColor } from "@graffiti/ui/Badge";
import { CountBar } from "@graffiti/ui/CountBar";
import type { CountBarLook } from "@graffiti/ui/CountBar";
import { CountBarKey } from "@graffiti/ui/CountBarKey";
import { ProgressGrid } from "@graffiti/ui/ProgressGrid";
import { ProgressLabel } from "@graffiti/ui/ProgressLabel";
import { StatTiles } from "@graffiti/ui/StatTiles";
import { Button, Group, Progress, Stack } from "@mantine/core";
import { useState } from "react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** Counts that lead a page, and how far along something is. */
export function StatsAndProgress() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Stats and progress"
        description="Counts that lead a page, and how far along something is."
        entries={["StatTiles", "ProgressLabel", "ProgressGrid", "Progress", "CountBar"]}
      />

      <Entry
        name="StatTiles"
        from="@graffiti/ui/StatTiles"
        purpose="How many are in each group, as a row of tiles over grouped lists, each in its group’s color. A tile with any jumps to its group’s section; an empty one stays, dimmed, so the row always reads the same way. Each is Mantine’s Stat in a Card. CountTiles is a deprecated alias."
        props={[["tiles", "id, label, count, color, and target, the section’s element id"]]}
        insteadOf="a row of numbers in buttons with CSS of their own"
        wide
      >
        <Variant label="One group empty">
          <StatTiles
            tiles={[
              { id: "due", label: "Due or late", count: 2, color: "red", target: "ui-due" },
              { id: "blocked", label: "Blocked", count: 0, color: "orange", target: "ui-blocked" },
              { id: "review", label: "In review", count: 5, color: "violet", target: "ui-review" },
            ]}
          />
        </Variant>
      </Entry>

      <Entry
        name="ProgressLabel"
        from="@graffiti/ui/ProgressLabel"
        purpose="How far along something is, as a row: what’s happening, the percentage, and a thin bar that moves to each new value."
        props={[
          ["label", "what’s happening"],
          ["value", "0 to 100"],
          ["color", 'toneColor("warning") for one that needs attention'],
          ["captions", "lines under the bar, one in the warning tone"],
        ]}
        insteadOf="a Progress with a label and percentage laid out by hand"
      >
        <Variant label="Under way">
          <AdvancingProgress />
        </Variant>
        <Variant label="With captions">
          <ProgressLabel label="Weekly" value={34} captions={[{ text: "resets Mon 9:00" }]} />
        </Variant>
        <Variant label="Needs attention">
          <ProgressLabel
            label="Storage"
            value={84}
            color={toneColor("warning")}
            captions={[{ text: "on pace for 104%", tone: "warning" }]}
          />
        </Variant>
      </Entry>

      <Entry
        name="ProgressGrid"
        from="@graffiti/ui/ProgressGrid"
        purpose="ProgressLabels side by side in cells of one width, as many to a row as fit, so limits and quotas line up."
        insteadOf="a SimpleGrid of progress bars with columns of its own"
        wide
      >
        <Variant label="Three limits, one near its end">
          <ProgressGrid>
            <ProgressLabel label="Requests" value={34} captions={[{ text: "resets in 3 h" }]} />
            <ProgressLabel
              label="Storage"
              value={82}
              color={toneColor("warning")}
              captions={[
                { text: "resets Mon 9:00" },
                { text: "on pace for 104%", tone: "warning" },
              ]}
            />
            <ProgressLabel label="Builds" value={12} captions={[{ text: "resets Mon 9:00" }]} />
          </ProgressGrid>
        </Variant>
      </Entry>

      <Entry
        name="Progress"
        from="@mantine/core"
        purpose="The bar under ProgressLabel, alone only where a label sits elsewhere. The theme gives it a shallow groove and a fill with a hairline highlight; animated adds a soft sheen while it’s working."
        props={[
          ["size", "sm"],
          ["animated", "while it’s working"],
          ["aria-label", "always, since it has no label of its own"],
        ]}
      >
        <Variant label="Working">
          <Progress value={42} size="sm" animated aria-label="Example import" />
        </Variant>
        <Variant label="Done">
          <Progress value={100} size="sm" aria-label="Example import" />
        </Variant>
      </Entry>

      <Entry
        name="CountBar"
        from="@graffiti/ui/CountBar"
        purpose="A count split into parts, as a bar as long as its share of the largest beside it, so a column of them compares on one scale. Each part is a section in its own color, named with its count on hover. Name the colors once under the bars with CountBarKey."
        props={[
          ["parts", "count, label read after the count (“in review”), and color, in drawing order"],
          ["max", "the largest total among the bars it sits with"],
          ["look", "track for near-square bars along a pale track, on the bars and their key"],
        ]}
        insteadOf="spans with percentage widths and colors of their own"
        wide
      >
        <Variant label="A column on one scale">
          <ExampleLoads look="round" />
        </Variant>
        <Variant label="Along a track">
          <ExampleLoads look="track" />
        </Variant>
      </Entry>
    </Stack>
  );
}

/** Three people's open tickets in progress, in review, and to do, for CountBar. */
const EXAMPLE_LOADS: ReadonlyArray<[number, number, number]> = [
  [3, 2, 3],
  [1, 1, 2],
  [0, 1, 0],
];

/** A CountBar for each of them, with their key. */
function ExampleLoads({ look }: { look: CountBarLook }) {
  return (
    <Stack gap="xs">
      {EXAMPLE_LOADS.map((load) => (
        <CountBar
          key={load.join()}
          look={look}
          max={8}
          parts={[
            { count: load[0], label: "in progress", color: toneColor("info") },
            { count: load[1], label: "in review", color: "cyan" },
            { count: load[2], label: "to do", color: toneColor("neutral") },
          ]}
        />
      ))}
      <CountBarKey
        look={look}
        items={[
          { label: "In progress", color: toneColor("info") },
          { label: "In review", color: "cyan" },
          { label: "To do", color: toneColor("neutral") },
        ]}
      />
    </Stack>
  );
}

/** A ProgressLabel that moves on with each click, so its fill's motion shows. */
function AdvancingProgress() {
  const [value, setValue] = useState(46);
  return (
    <Stack gap="sm">
      <ProgressLabel label="Uploading example.png" value={value} />
      <Group>
        <Button
          size="compact-sm"
          variant="default"
          onClick={() => setValue((current) => (current >= 90 ? 8 : Math.min(100, current + 18)))}
        >
          Advance
        </Button>
      </Group>
    </Stack>
  );
}
