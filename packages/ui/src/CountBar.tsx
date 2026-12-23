import { Progress, Tooltip } from "@mantine/core";
import type { MantineColor, MantineSize } from "@mantine/core";

import { usePlaceholder } from "./loading/Placeholder.tsx";

/** One part of a `CountBar`: how many, what they are, and the color they're drawn in. */
export interface CountBarPart {
  count: number;
  /** What the count is of, read after it: "in review" for "3 in review". */
  label: string;
  color: MantineColor;
}

/** The shortest a bar gets, as a share of the longest, so a small count still shows. */
const SHORTEST = 8;

/**
 * A count split into parts, as a bar whose length is its share of `max`, so bars in a column
 * compare on one scale (each person's open tickets beside the busiest person's). Each part is a
 * section in its own color, named with its count on hover. Mantine's `Progress` underneath, with
 * its look from the theme. Name the colors once beside the bars with `CountBarKey`. Inside a
 * `Placeholder`, `parts` of `undefined` (not known yet) draw the empty groove.
 */
export function CountBar({
  parts,
  max,
  size = "md",
}: {
  /** In the order they're drawn; parts with no count are left out. */
  parts: ReadonlyArray<CountBarPart> | undefined;
  /** The largest total among the bars it's compared with. */
  max: number;
  size?: MantineSize | number | undefined;
}) {
  const placeholder = usePlaceholder();
  if (parts === undefined) {
    return placeholder ? <Progress.Root size={size} w="60%" aria-hidden /> : null;
  }
  const shown = parts.filter((part) => part.count > 0);
  const total = shown.reduce((sum, part) => sum + part.count, 0);
  return (
    <Progress.Root size={size} w={`${Math.max(SHORTEST, (total / Math.max(1, max)) * 100)}%`}>
      {shown.map((part) => (
        <Tooltip key={part.label} label={`${part.count} ${part.label}`}>
          <Progress.Section
            value={(part.count / total) * 100}
            color={part.color}
            aria-label={`${part.count} ${part.label}`}
          />
        </Tooltip>
      ))}
    </Progress.Root>
  );
}
