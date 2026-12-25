import { VisuallyHidden } from "@mantine/core";

import { Badge } from "./Badge.tsx";

/** Tabular figures, so a count that changes doesn't shift what sits beside it. */
const FIGURES = { fontVariantNumeric: "tabular-nums" } as const;

/**
 * How many things wait, beside a menu item, tab, or heading: the number alone, and nothing at
 * zero. Neutral for a plain count; `warning` when they need the viewer; `danger` when one of them
 * is urgent. `more` says there are at least that many ("15+"), when the rest can't be counted.
 * `label` finishes the sentence for screen readers ("need you" reads "3 need you").
 */
export function CountBadge({
  count,
  tone = "neutral",
  more = false,
  size = "sm",
  label,
}: {
  count: number;
  tone?: "neutral" | "asks" | "warning" | "danger" | undefined;
  more?: boolean | undefined;
  /** `xs` fits inside a small control, like a tab, without making it taller. */
  size?: "xs" | "sm" | undefined;
  label?: string | undefined;
}) {
  if (count <= 0) {
    return null;
  }
  return (
    <Badge tone={tone} size={size} style={FIGURES}>
      {more ? `${count}+` : count}
      {label && <VisuallyHidden> {label}</VisuallyHidden>}
    </Badge>
  );
}
