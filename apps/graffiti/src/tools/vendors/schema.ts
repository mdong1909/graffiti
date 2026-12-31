import { CONVERSATION_LIMITS, isCommentId } from "@graffiti/shared/conversations/conversations.ts";
import { REACTION_EMOJI } from "@graffiti/shared/reactions.ts";
import { z } from "zod";

const ZCommentIdSchema = z.string().refine(isCommentId);
const ZCommentTextSchema = z.string().trim().min(1).max(CONVERSATION_LIMITS.length);

export const ZCommentSchema = z.object({
  /** The conversation's key. */
  conversation: z.string(),
  /** Picked in the browser, so sending it again saves it once. */
  id: ZCommentIdSchema,
  /** The comment it answers. Left out for one that isn't a reply. */
  parentId: ZCommentIdSchema.optional(),
  markdown: ZCommentTextSchema,
});

export const ZEditCommentSchema = z.object({
  id: ZCommentIdSchema,
  markdown: ZCommentTextSchema,
});

export const ZDeleteCommentSchema = z.object({
  id: ZCommentIdSchema,
});

export const ZReactToCommentSchema = z.object({
  id: ZCommentIdSchema,
  emoji: z.enum(REACTION_EMOJI),
  /** False takes the reaction back. */
  isOn: z.boolean(),
});

export type EditCommentInput = z.infer<typeof ZEditCommentSchema>;
export type ReactToCommentInput = z.infer<typeof ZReactToCommentSchema>;
