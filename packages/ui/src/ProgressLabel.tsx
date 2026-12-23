import { readableText } from "@graffiti/shared/theme/color.ts";
import { Group, Progress, Stack, Text } from "@mantine/core";
import type { MantineColor } from "@mantine/core";
import { useId } from "react";
import type { ReactNode } from "react";

import { toneColor } from "./Badge.tsx";

/** A line under a `ProgressLabel`'s bar, dimmed unless it's a warning. */
export interface ProgressCaption {
  text: ReactNode;
  tone?: "warning" | undefined;
}

/**
 * How far along something is, as a row: what's happening on the left, the percentage on the
 * right, over a thin bar. Mantine's `Progress` underneath, with its look from the theme. Fits
 * anywhere a row fits; for a whole area waiting on fate, use `FateLoading`. `captions` are a
 * line or two under the bar ("resets in 3 h"), dimmed, or in the warning tone for one that
 * needs attention. Lay several out with `ProgressGrid`.
 */
export function ProgressLabel({
  label,
  value,
  color,
  captions,
}: {
  /** What's happening: "Uploading session.jsonl". */
  label: ReactNode;
  /** From 0 to 100. */
  value: number;
  color?: MantineColor | undefined;
  /** Lines under the bar, each cut short to one line: "resets in 3 h", "on pace for 80%". */
  captions?: ReadonlyArray<ProgressCaption> | undefined;
}) {
  const id = useId();
  const percent = Math.round(Math.min(100, Math.max(0, value)));
  return (
    <Stack gap={8}>
      <Group justify="space-between" wrap="nowrap" gap="sm">
        <Text id={id} size="sm" fw={500} truncate>
          {label}
        </Text>
        <Text size="sm" c="dimmed" style={{ fontVariantNumeric: "tabular-nums" }}>
          {percent}%
        </Text>
      </Group>
      <Progress
        value={percent}
        size="sm"
        {...(color !== undefined && { color })}
        aria-labelledby={id}
      />
      {captions && captions.length > 0 && (
        <div>
          {captions.map((caption, index) => (
            <Text
              key={index}
              size="xs"
              c={caption.tone ? readableText(toneColor(caption.tone)) : "dimmed"}
              truncate
            >
              {caption.text}
            </Text>
          ))}
        </div>
      )}
    </Stack>
  );
}
