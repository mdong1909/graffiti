import { formatDuration } from "@graffiti/shared/time/time.ts";

import { useSecond } from "./TimeProvider.tsx";

/**
 * How long something on screen has been going, counting up each second: "12s", "2m 5s". For work
 * someone is watching, such as an agent's running step or the head of its turn, inside words or a
 * row's own mark that it's running. In a list, where a second doesn't matter, use `LiveFor`.
 * Renders nothing until the page hydrates.
 */
export function Elapsed({
  since,
}: {
  /** When it started, in ms since the epoch. */
  since: number;
}) {
  const now = useSecond();
  return now === null ? null : (
    <span style={{ fontVariantNumeric: "tabular-nums" }}>
      {formatDuration(Math.max(0, now - since))}
    </span>
  );
}
