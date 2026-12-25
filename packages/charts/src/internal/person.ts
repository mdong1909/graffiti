import type { ChartColor } from "../core/paint.ts";
import { chartSeriesColor } from "../core/paint.ts";

/**
 * A person's color when they don't bring one, or any named thing's (a log's source): the same name
 * always gets the same color.
 */
export function personColor(name: string): ChartColor {
  let hash = 0;
  for (const letter of name) {
    hash = (hash * 31 + (letter.codePointAt(0) ?? 0)) >>> 0;
  }
  return chartSeriesColor(hash);
}

/** Up to two initials from a name, for a face without a photo: "Rosa Diaz" is "RD". */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/**
 * `AccountAvatar`'s props for a person's face: their initials tinted in their color, or the one
 * `personColor` gives them, so faces without a photo tell apart at a glance, as on the canvas.
 */
export function personAvatarTint(person: {
  readonly name: string;
  readonly color?: ChartColor | undefined;
}) {
  return { variant: "light" as const, color: person.color ?? personColor(person.name) };
}
