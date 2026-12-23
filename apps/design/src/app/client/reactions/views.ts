// @ts-nocheck -- it reads records, and there is no server to type them yet

import { view } from "react-fate";

import type { Reactions } from "../../records.ts";
import { PersonAvatarView, PersonNameView } from "../identity/views.ts";

/**
 * Someone who reacted: their face on a chip and their name in its list, and their username and
 * name read here too, for the chips' own grouping.
 */
const ReactorView = { ...PersonAvatarView, ...PersonNameView, id: true, name: true } as const;

/** Everything on one target, for a row of reactions. */
export const ReactionsView = view<Reactions>()({
  id: true,
  target: true,
  groups: {
    items: {
      node: {
        id: true,
        emoji: true,
        count: true,
        mine: true,
        people: { items: { node: ReactorView } },
      },
    },
  },
  viewer: ReactorView,
});

/** The viewer's live shard of what's on `target` (`src/shared/reactions.ts`). */
export function reactionsRequest(target: string) {
  return { reactions: { args: { target }, view: ReactionsView } } as const;
}
