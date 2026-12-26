import "@mantine/core/styles/ColorSwatch.layer.css";
import { ColorSwatch, Group } from "@mantine/core";
import type { MantineColor } from "@mantine/core";

import type { CountBarLook } from "./CountBar.tsx";

import classes from "./CountBar.module.css";

/** One color in a `CountBarKey`, and what it stands for. */
export interface CountBarKeyItem {
  label: string;
  color: MantineColor;
}

/**
 * What a column of `CountBar`s' colors mean, named once under the bars rather than on every bar:
 * a small swatch in each color beside its name, dimmed, wrapping when it runs out of room.
 */
export function CountBarKey({
  items,
  look = "round",
}: {
  items: ReadonlyArray<CountBarKeyItem>;
  /** Its bars' look. */
  look?: CountBarLook | undefined;
}) {
  return (
    <Group component="span" gap={10} fz="xs" c="dimmed" style={{ userSelect: "none" }}>
      {items.map((item) => (
        <Group key={item.label} component="span" gap={4} wrap="nowrap">
          <ColorSwatch
            component="span"
            color={`var(--mantine-color-${item.color}-filled)`}
            size={8}
            radius="xs"
            withShadow={false}
            {...(look === "track" && { className: classes.square })}
          />
          {item.label}
        </Group>
      ))}
    </Group>
  );
}
