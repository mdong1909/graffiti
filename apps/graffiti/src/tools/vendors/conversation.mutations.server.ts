import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import type { FateContext } from "../../server/fate/context";
import { readRecord, viewerMutation } from "../../server/fate/define";
import type { FateSelection } from "../../server/fate/define";
import {
  commentOnVendor,
  deleteVendorComment,
  editVendorComment,
  reactToVendorComment,
} from "./comments.server";
import {
  commentDataView,
  conversationDataView,
  findComments,
  findConversation,
} from "./conversation.fate.server";
import { formatConversationKey, parseVendorConversation } from "./paths";
import {
  ZCommentSchema,
  ZDeleteCommentSchema,
  ZEditCommentSchema,
  ZReactToCommentSchema,
} from "./schema";

export const conversationMutations = {
  "conversation.comment": viewerMutation({
    type: "Comment",
    input: ZCommentSchema,
    resolve: async ({
      ctx,
      viewer,
      input: { conversation, id, parentId = null, markdown },
      selection,
    }) => {
      const vendorId = parseVendorConversation(conversation);

      if (vendorId === null) {
        throw notFound("Vendor");
      }

      await commentOnVendor(viewer.id, { id, vendorId, parentId, text: markdown });

      return await readComment(ctx, id, selection);
    },
  }),

  "conversation.edit": viewerMutation({
    type: "Comment",
    input: ZEditCommentSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await editVendorComment(viewer.id, input);

      return await readComment(ctx, input.id, selection);
    },
  }),

  "conversation.delete": viewerMutation({
    type: "Conversation",
    input: ZDeleteCommentSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readConversation(ctx, await deleteVendorComment(viewer.id, input.id), selection),
  }),

  "conversation.react": viewerMutation({
    type: "Conversation",
    input: ZReactToCommentSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readConversation(ctx, await reactToVendorComment(viewer.id, input), selection),
  }),
};

const readComment = async (ctx: FateContext, id: string, selection: FateSelection) => {
  const [comment] = await findComments(ctx, [id]);

  if (!comment) {
    throw notFound("Comment");
  }

  return await readRecord(ctx, commentDataView, comment, selection);
};

const readConversation = async (ctx: FateContext, vendorId: string, selection: FateSelection) => {
  const conversation = await findConversation(ctx, formatConversationKey(vendorId));

  if (!conversation) {
    throw notFound("Vendor");
  }

  return await readRecord(ctx, conversationDataView, conversation, selection);
};

const notFound = (what: "Vendor" | "Comment") =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: `${what} not found`,
  });
