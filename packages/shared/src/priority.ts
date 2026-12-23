/**
 * The P-scale Cloudflare pages and files incidents on: P1 pages someone, P4 is informational.
 * One map from a priority to its color and name, so alerts, incidents, and Status agree.
 */

/** 1, the most urgent, through 4. */
export type Priority = 1 | 2 | 3 | 4;

/** A priority's color: P1 red, P2 orange, P3 yellow, and P4 or none gray. */
export function priorityColor(priority: number | null): "red" | "orange" | "yellow" | "gray" {
  switch (priority) {
    case 1:
      return "red";
    case 2:
      return "orange";
    case 3:
      return "yellow";
    default:
      return "gray";
  }
}

/** `Critical`, `High`, `Medium`, `Low`; null without a priority on the scale. */
export function priorityName(priority: number | null): string | null {
  switch (priority) {
    case 1:
      return "Critical";
    case 2:
      return "High";
    case 3:
      return "Medium";
    case 4:
      return "Low";
    default:
      return null;
  }
}

/**
 * The numeral a PriorityMark of `size` px draws for P1 to P4, in its 24-unit box (a little
 * smaller in P2's triangle, to fit under its point), or null when it would be drawn under 12px,
 * the smallest text anywhere, or the priority has no number. Every one reads from 28px, a row's
 * mark (`PriorityRowMark`).
 */
export function priorityNumeral(priority: number | null, size: number): number | null {
  if (priority === null || priority < 1 || priority > 4) {
    return null;
  }
  const numeral = priority === 2 ? 10.5 : 11;
  return (size * numeral) / 24 >= 12 ? numeral : null;
}
