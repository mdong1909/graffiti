import { Button, Group, Text } from "@mantine/core";
import { DesktopIcon, DeviceMobileIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import type { SketchEntry } from "../sketches/sketch";
import type { SketchView } from "../sketches/view";

import classes from "./sketch-bar.module.css";

type SketchBarProps = {
  current: SketchEntry;
  /** Every sketch of the same tool, to switch between. */
  sketches: ReadonlyArray<SketchEntry>;
  view: SketchView;
};

/** Over a sketch: its tool's other sketches, a phone's width, and what the sketch gives up. */
export const SketchBar = ({ current, sketches, view }: SketchBarProps) => {
  const isPhone = view === "phone";
  const suffix = isPhone ? "?view=phone" : "";

  return (
    <div className={classes.bar}>
      <Group gap="xs" justify="space-between">
        <Group gap={4} component="nav" aria-label="Sketches">
          {sketches.map((entry) => {
            const isCurrent = entry.name === current.name;

            return (
              <Button
                key={entry.name}
                component={Link}
                href={`${entry.href}${suffix}`}
                size="compact-sm"
                variant={isCurrent ? "light" : "subtle"}
                aria-current={isCurrent ? "page" : undefined}
              >
                {entry.sketch.title}
              </Button>
            );
          })}
        </Group>

        <Button
          component={Link}
          href={isPhone ? current.href : `${current.href}?view=phone`}
          size="compact-sm"
          variant="default"
          leftSection={isPhone ? <DesktopIcon size={14} /> : <DeviceMobileIcon size={14} />}
        >
          {isPhone ? "Full width" : "Phone width"}
        </Button>
      </Group>

      <Text size="xs" c="dimmed">
        {current.sketch.summary} {current.sketch.tradeOff}
      </Text>
    </div>
  );
};
