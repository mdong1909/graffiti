import { Loader, RingProgress } from "@mantine/core";
import type { MantineColor } from "@mantine/core";
import { WarningCircleIcon } from "@phosphor-icons/react";

import { MOTION_MS } from "./theme/theme.ts";

/**
 * How far one file is, in the space of an icon. A number draws Mantine's `RingProgress`; null
 * (a send that can't count its bytes, like a fate mutation, or a file being prepared) draws the
 * spinner every wait uses; `failed` draws a warning. 20px by default, the size of an
 * `AttachmentChip`'s thumb.
 */
export function UploadRing({
  value,
  failed = false,
  size = 20,
  color = "blue",
}: {
  /** From 0 to 100, or null when it can't be counted. */
  value: number | null;
  failed?: boolean | undefined;
  size?: number | undefined;
  color?: MantineColor | undefined;
}) {
  if (failed) {
    return (
      <WarningCircleIcon
        size={size - 2}
        weight="fill"
        color="var(--mantine-color-red-6)"
        aria-label="Failed"
      />
    );
  }
  if (value === null) {
    return <Loader size={size - 4} color={color} aria-label="Saving" />;
  }
  return (
    <RingProgress
      size={size}
      thickness={Math.max(2, size / 9)}
      roundCaps
      transitionDuration={MOTION_MS.base}
      sections={[{ value, color }]}
      rootColor="light-dark(var(--mantine-color-gray-3), var(--mantine-color-dark-4))"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${value}%`}
    />
  );
}
