import { Button, Code, Group, Text } from "@mantine/core";
import { DesktopIcon, DeviceMobileIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import type { SketchEntry } from "../sketches/sketch";
import { getLetter, groupSketches } from "../sketches/sketch";
import type { SketchView } from "../sketches/view";

import classes from "./sketch-bar.module.css";

type SketchBarProps = {
  current: SketchEntry;
  /** Every sketch of the same tool, to switch between. */
  sketches: ReadonlyArray<SketchEntry>;
  view: SketchView;
};

/** Over a sketch: its tool's other sketches, its alternatives, a phone's width, and what the sketch gives up. */
export const SketchBar = ({ current, sketches, view }: SketchBarProps) => {
  const isPhone = view === "phone";
  const suffix = isPhone ? "?view=phone" : "";
  const groups = groupSketches(sketches);
  const alternatives = groups.find((group) => group.sketches.includes(current))?.sketches ?? [];

  return (
    <div className={classes.bar}>
      <Group gap="xs" justify="space-between">
        <Group gap={4} component="nav" aria-label="Sketches">
          {groups.map(({ title, sketches: [first] }) => {
            const isCurrent = first === alternatives[0];

            if (!first) {
              return null;
            }

            return (
              <Button
                key={first.name}
                component={Link}
                href={`${first.href}${suffix}`}
                size="compact-sm"
                variant={isCurrent ? "light" : "subtle"}
                aria-current={isCurrent || undefined}
              >
                {title}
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

      {alternatives.length > 1 && (
        <Group gap="xs" component="nav" aria-label="Alternatives">
          <Text size="xs" c="dimmed">
            Compare
          </Text>
          <Group gap={4}>
            {alternatives.map(({ name, href, sketch }, index) => {
              const isCurrent = name === current.name;

              return (
                <Button
                  key={name}
                  component={Link}
                  href={`${href}${suffix}`}
                  size="compact-sm"
                  variant={isCurrent ? "filled" : "default"}
                  aria-current={isCurrent ? "page" : undefined}
                >
                  {getLetter(index)}. {sketch.title}
                </Button>
              );
            })}
          </Group>
        </Group>
      )}

      <Text size="xs" c="dimmed">
        {current.sketch.summary} {current.sketch.tradeOff}
      </Text>

      {current.sketch.adds && (
        <Group gap={6}>
          <Text size="xs" c="dimmed">
            Would add
          </Text>
          {current.sketch.adds.map((name) => (
            <Code key={name}>{name}</Code>
          ))}
        </Group>
      )}
    </div>
  );
};
