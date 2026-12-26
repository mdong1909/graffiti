import type { BadgeTone } from "@graffiti/shared/badgeTone.ts";

/** How a thing stands now, as a badge. */
export type ThingState = {
  label: string;
  tone: BadgeTone;
};

/** What an event or a notification is about, as it is now. */
export type Thing = {
  /** What it's called now. Only an issue says, since its post is also about the contract or tender it follows. */
  title?: string;
  /** Where it opens. */
  href: string;
  /** Null when there is nothing to say of it. */
  state: ThingState | null;
};
