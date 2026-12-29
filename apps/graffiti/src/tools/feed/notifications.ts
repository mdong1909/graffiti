import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";

const ZPostSchema = z.object({
  title: z.string(),
});

/** What the bell says about the posts on home. Not to contractors: it names what a post says to staff, such as a contract. */
export const feedNotifications = defineToolEvents({
  permission: "feed.view",
  thingType: "post",
  kinds: {
    "feed.commented": defineEvent(ZPostSchema, () => ({
      sentence: `${LINE_ACTOR} commented on ${LINE_TARGET}`,
    })),
    "feed.reacted": defineEvent(ZPostSchema.extend({ emoji: z.string() }), ({ emoji }) => ({
      sentence: `${LINE_ACTOR} reacted ${emoji} to ${LINE_TARGET}`,
    })),
    "feed.commentReacted": defineEvent(ZPostSchema.extend({ emoji: z.string() }), ({ emoji }) => ({
      sentence: `${LINE_ACTOR} reacted ${emoji} to your comment on ${LINE_TARGET}`,
    })),
  },
});
