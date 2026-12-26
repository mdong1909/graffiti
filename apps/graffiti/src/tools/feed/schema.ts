import { z } from "zod";

import { MAX_COMMENT } from "../issues/schema";

/** What someone can react with. Reactions stored before one is taken out are still shown. */
export const REACTION_EMOJI = ["👍", "✅", "👀", "❤️", "🎉", "🙏", "😂", "😢"] as const;

export const ZReactFeedPostSchema = z.object({
  /** The post's. */
  id: z.string(),
  emoji: z.enum(REACTION_EMOJI),
  /** False takes the reaction back. */
  isOn: z.boolean(),
});

export const ZReactFeedPostCommentSchema = ZReactFeedPostSchema.extend({
  commentId: z.string(),
});

export const ZCommentFeedPostSchema = z.object({
  /** The post's. */
  id: z.string(),
  text: z.string().trim().min(1).max(MAX_COMMENT),
});

export const ZDeleteFeedPostCommentSchema = z.object({
  /** The post's. */
  id: z.string(),
  commentId: z.string(),
});

export const ZReadFeedSchema = z.object({
  /** The feed's `loadedAt` when it was read to the end of what's new. In ms since the epoch. */
  upTo: z.number().int().min(0).max(8_640_000_000_000_000),
});

export type ReactFeedPostInput = z.infer<typeof ZReactFeedPostSchema>;
export type ReactFeedPostCommentInput = z.infer<typeof ZReactFeedPostCommentSchema>;
export type CommentFeedPostInput = z.infer<typeof ZCommentFeedPostSchema>;
export type DeleteFeedPostCommentInput = z.infer<typeof ZDeleteFeedPostCommentSchema>;
