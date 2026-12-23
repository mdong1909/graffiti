import { demoPerson } from "@graffiti/shared/demo/people.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";

/**
 * The people every panel's simulated `preview` draws, the same everywhere, so previews read alike
 * from panel to panel. They and what they did are made up.
 */
export const PREVIEW_PEOPLE = {
  sitamet: { name: "Sita Met", color: "teal" },
  thealexample: { name: "Alex Ample", color: "orange" },
  caseycorp: { name: "Casey Example", color: "grape" },
  "sample-blue": { name: "Blue Sample", color: "blue" },
  nmcfake: { name: "Namey McFakerson", color: "pink" },
  patplaceholder: { name: "Pat Placeholder", color: "indigo" },
  leelorem: { name: "Lee Lorem", color: "cyan" },
  "i-p-s-a": { name: "Ipsa Ipsum", color: "lime" },
} as const satisfies Record<string, { name: string; color: ToolColor }>;

export type PreviewPersonKey = keyof typeof PREVIEW_PEOPLE;

/** Someone's avatar, or `null` to draw their initials. */
export function previewAvatar(who: PreviewPersonKey): string | null {
  return demoPerson(who)?.avatar ?? null;
}
