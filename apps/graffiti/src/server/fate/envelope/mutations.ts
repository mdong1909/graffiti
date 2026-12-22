import { db } from "@graffiti/db";
import { EnvelopeType } from "@graffiti/db/enums";
import { envelopes, folders } from "@graffiti/db/schema";
import { TEAM_DOCUMENT_VISIBILITY_MAP } from "@graffiti/lib/constants/teams";
import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { updateDocumentMeta } from "@graffiti/lib/server-only/document-meta/upsert-document-meta";
import { cancelDocument } from "@graffiti/lib/server-only/document/cancel-document";
import { deleteDocument } from "@graffiti/lib/server-only/document/delete-document";
import { sendDocument } from "@graffiti/lib/server-only/document/send-document";
import { createAttachment } from "@graffiti/lib/server-only/envelope-attachment/create-attachment";
import { deleteAttachment } from "@graffiti/lib/server-only/envelope-attachment/delete-attachment";
import { duplicateEnvelope } from "@graffiti/lib/server-only/envelope/duplicate-envelope";
import { getMultipleEnvelopeWhere } from "@graffiti/lib/server-only/envelope/get-envelopes-by-ids";
import { updateEnvelope } from "@graffiti/lib/server-only/envelope/update-envelope";
import { createOrGetShareLink } from "@graffiti/lib/server-only/share/create-or-get-share-link";
import {
  ZDistributeEnvelopeMetaSchema,
  ZUpdateEnvelopeRequestSchema,
} from "@graffiti/lib/types/envelope/update-envelope";
import type { SessionUser } from "@graffiti/lib/types/session-user";
import { isHttpUrl } from "@graffiti/lib/utils/is-http-url";
import { logger } from "@graffiti/lib/utils/logger";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { and, eq, inArray } from "drizzle-orm";
import pMap from "p-map";
import { z } from "zod";

import type { FateContext } from "../context";
import { readRecord, viewerMutation } from "../define";
import type { FateSelection } from "../define";
import { envelopeRecordId, parseEnvelopeRecordId } from "./record-ids";
import {
  envelopeAttachmentDataView,
  envelopeDataView,
  loadEnvelopeRecord,
  toEnvelopeAttachmentRecord,
} from "./types";

/**
 * What answers a delete: only the id, which is all the browser needs to drop the record from its lists.
 */
const deletedEnvelopeDataView = dataView<{ id: string }>("Envelope")({
  id: true,
});

const deletedEnvelopeAttachmentDataView = dataView<{ id: string }>("EnvelopeAttachment")({
  id: true,
});

export type EnvelopeBulkResultRecord = {
  id: string;
  /**
   * How many envelopes were moved, deleted or cancelled.
   */
  count: number;
  /**
   * The envelopes that failed, or that the viewer may not change.
   */
  failedIds: Array<string>;
};

/**
 * What a bulk action answers. Not a stored record: never readable by id.
 */
export const envelopeBulkResultDataView = dataView<EnvelopeBulkResultRecord>("EnvelopeBulkResult")({
  id: true,
  count: true,
  failedIds: true,
});

export type EnvelopeBulkResult = Entity<typeof envelopeBulkResultDataView, "EnvelopeBulkResult">;

type EnvelopeShareLinkRecord = {
  /**
   * The link's slug: the path after `/share/`.
   */
  id: string;
  slug: string;
  email: string;
};

/**
 * The signed-in user's share link for a document. Not a stored record: never readable by id.
 */
export const envelopeShareLinkDataView = dataView<EnvelopeShareLinkRecord>("EnvelopeShareLink")({
  id: true,
  slug: true,
  email: true,
});

export type EnvelopeShareLink = Entity<typeof envelopeShareLinkDataView, "EnvelopeShareLink">;

const ZTeamEnvelopeSchema = z.object({
  teamId: z.number().int(),
  envelopeId: z.string(),
});

const ZEnvelopeIdsSchema = z.array(z.string()).min(1).max(100);

export const ZUpdateEnvelopeInputSchema = ZUpdateEnvelopeRequestSchema.extend({
  teamId: z.number().int(),
});

export const ZCancelEnvelopeInputSchema = ZTeamEnvelopeSchema.extend({
  reason: z.string().optional(),
});

export const ZDuplicateEnvelopeInputSchema = ZTeamEnvelopeSchema.extend({
  envelopeId: z.string().min(1),
  includeRecipients: z.boolean().optional().default(true),
  includeFields: z.boolean().optional().default(true),
  includeContents: z.boolean().optional().default(true),
});

export const ZDistributeEnvelopeInputSchema = ZTeamEnvelopeSchema.extend({
  meta: ZDistributeEnvelopeMetaSchema.optional(),
});

export const ZRedistributeEnvelopeInputSchema = ZTeamEnvelopeSchema.extend({
  recipients: z.array(z.number()).min(1),
});

export const ZBulkMoveEnvelopesInputSchema = z.object({
  teamId: z.number().int(),
  envelopeIds: ZEnvelopeIdsSchema,
  envelopeType: z.nativeEnum(EnvelopeType),
  folderId: z.string().nullable(),
});

export const ZBulkDeleteEnvelopesInputSchema = z.object({
  teamId: z.number().int(),
  envelopeIds: ZEnvelopeIdsSchema,
});

export const ZBulkCancelEnvelopesInputSchema = ZBulkDeleteEnvelopesInputSchema.extend({
  reason: z.string().optional(),
});

export const ZCreateEnvelopeAttachmentInputSchema = ZTeamEnvelopeSchema.extend({
  data: z.object({
    label: z.string().min(1, "Label is required"),
    data: z
      .string()
      .url("Must be a valid URL")
      .refine(isHttpUrl, "URL must use the http or https protocol"),
  }),
});

/**
 * `id` is the `Envelope` record id (`<teamId>:<envelopeId>`): fate's client drops the record with that id from its
 * cache once the delete succeeds.
 */
export const ZDeleteEnvelopeInputSchema = z.object({
  teamId: z.number().int(),
  id: z.string(),
});

export const ZDeleteEnvelopeAttachmentInputSchema = z.object({
  teamId: z.number().int(),
  id: z.string(),
});

export const envelopeMutations = {
  "envelope.update": viewerMutation({
    type: "Envelope",
    input: ZUpdateEnvelopeInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeId, data, meta = {} } = input;

      await updateEnvelope({
        userId: viewer.id,
        teamId,
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        data,
        meta,
        requestMetadata: ctx.metadata,
      });

      return await answerWithEnvelope(ctx, viewer, envelopeRecordId(teamId, envelopeId), selection);
    },
  }),

  "envelope.delete": viewerMutation({
    type: "Envelope",
    input: ZDeleteEnvelopeInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, id } = input;
      const recordId = parseEnvelopeRecordId(id);

      if (!recordId || recordId.teamId !== teamId) {
        throw new AppError(AppErrorCode.INVALID_BODY, {
          message: "id must be an envelope record id in the given team",
        });
      }

      const { envelopeId } = recordId;

      const unsafeEnvelope = await db.query.envelopes.findFirst({
        where: eq(envelopes.id, envelopeId),
        columns: {
          type: true,
        },
      });

      if (!unsafeEnvelope) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: "Envelope not found",
        });
      }

      if (unsafeEnvelope.type !== EnvelopeType.DOCUMENT) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: "Templates are not supported",
        });
      }

      await deleteDocument({
        userId: viewer.id,
        teamId,
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        requestMetadata: ctx.metadata,
      });

      return await readRecord(
        ctx,
        deletedEnvelopeDataView,
        {
          id,
        },
        selection,
      );
    },
  }),

  "envelope.cancel": viewerMutation({
    type: "Envelope",
    input: ZCancelEnvelopeInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeId, reason } = input;

      await cancelDocument({
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        userId: viewer.id,
        teamId,
        reason,
        requestMetadata: ctx.metadata,
      });

      return await answerWithEnvelope(ctx, viewer, envelopeRecordId(teamId, envelopeId), selection);
    },
  }),

  "envelope.duplicate": viewerMutation({
    type: "Envelope",
    input: ZDuplicateEnvelopeInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeId, includeRecipients, includeFields, includeContents } = input;

      const duplicatedEnvelope = await duplicateEnvelope({
        userId: viewer.id,
        teamId,
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        requestMetadata: ctx.metadata,
        overrides: {
          includeRecipients,
          includeFields,
          includeContents,
        },
      });

      return await answerWithEnvelope(
        ctx,
        viewer,
        envelopeRecordId(teamId, duplicatedEnvelope.id),
        selection,
      );
    },
  }),

  "envelope.distribute": viewerMutation({
    type: "Envelope",
    input: ZDistributeEnvelopeInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeId, meta = {} } = input;

      if (Object.values(meta).length > 0) {
        await updateDocumentMeta({
          userId: viewer.id,
          teamId,
          id: {
            type: "envelopeId",
            id: envelopeId,
          },
          subject: meta.subject,
          message: meta.message,
          dateFormat: meta.dateFormat,
          timezone: meta.timezone,
          redirectUrl: meta.redirectUrl,
          distributionMethod: meta.distributionMethod,
          emailSettings: meta.emailSettings ?? undefined,
          language: meta.language,
          emailReplyTo: meta.emailReplyTo,
          requestMetadata: ctx.metadata,
        });
      }

      await sendDocument({
        userId: viewer.id,
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        teamId,
        requestMetadata: ctx.metadata,
      });

      return await answerWithEnvelope(ctx, viewer, envelopeRecordId(teamId, envelopeId), selection);
    },
  }),

  "envelope.redistribute": viewerMutation({
    type: "Envelope",
    input: ZRedistributeEnvelopeInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeId, recipients } = input;

      // fate's client generator evaluates this module in Node, which cannot load the email templates
      // `resend-document` renders at import time, so it is loaded when the mutation runs.
      const { resendDocument } = await import("@graffiti/lib/server-only/document/resend-document");

      await resendDocument({
        userId: viewer.id,
        teamId,
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        recipients,
        requestMetadata: ctx.metadata,
      });

      return await answerWithEnvelope(ctx, viewer, envelopeRecordId(teamId, envelopeId), selection);
    },
  }),

  "envelope.bulkMove": viewerMutation({
    type: "EnvelopeBulkResult",
    input: ZBulkMoveEnvelopesInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeIds, envelopeType, folderId } = input;

      const { envelopeWhere, team } = await getMultipleEnvelopeWhere({
        ids: {
          type: "envelopeId",
          ids: envelopeIds,
        },
        userId: viewer.id,
        teamId,
        type: envelopeType,
      });

      if (folderId) {
        // The user's membership of the team was already validated by the envelope condition above.
        const folder = await db.query.folders.findFirst({
          where: and(
            eq(folders.id, folderId),
            eq(folders.teamId, team.id),
            eq(folders.type, envelopeType),
            inArray(folders.visibility, TEAM_DOCUMENT_VISIBILITY_MAP[team.currentTeamRole]),
          ),
        });

        if (!folder) {
          throw new AppError(AppErrorCode.NOT_FOUND, {
            message: "Folder not found or access denied",
          });
        }
      }

      const movedEnvelopes = await db
        .update(envelopes)
        .set({
          folderId,
        })
        .where(envelopeWhere)
        .returning({
          id: envelopes.id,
        });

      return await readRecord(
        ctx,
        envelopeBulkResultDataView,
        {
          id: crypto.randomUUID(),
          count: movedEnvelopes.length,
          failedIds: [],
        },
        selection,
      );
    },
  }),

  "envelope.bulkDelete": viewerMutation({
    type: "EnvelopeBulkResult",
    input: ZBulkDeleteEnvelopesInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeIds } = input;

      const result = await runOnDocuments({
        viewer,
        teamId,
        envelopeIds,
        action: "delete",
        run: async (envelopeId) => {
          await deleteDocument({
            id: {
              type: "envelopeId",
              id: envelopeId,
            },
            userId: viewer.id,
            teamId,
            requestMetadata: ctx.metadata,
          });
        },
      });

      return await readRecord(ctx, envelopeBulkResultDataView, result, selection);
    },
  }),

  "envelope.bulkCancel": viewerMutation({
    type: "EnvelopeBulkResult",
    input: ZBulkCancelEnvelopesInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeIds, reason } = input;

      const result = await runOnDocuments({
        viewer,
        teamId,
        envelopeIds,
        action: "cancel",
        run: async (envelopeId) => {
          await cancelDocument({
            id: {
              type: "envelopeId",
              id: envelopeId,
            },
            userId: viewer.id,
            teamId,
            reason,
            requestMetadata: ctx.metadata,
          });
        },
      });

      return await readRecord(ctx, envelopeBulkResultDataView, result, selection);
    },
  }),

  "envelope.createShareLink": viewerMutation({
    type: "EnvelopeShareLink",
    input: z.object({
      envelopeId: z.string(),
    }),
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { slug, email } = await createOrGetShareLink({
        envelopeId: input.envelopeId,
        userId: viewer.id,
      });

      return await readRecord(
        ctx,
        envelopeShareLinkDataView,
        {
          id: slug,
          slug,
          email,
        },
        selection,
      );
    },
  }),

  "envelopeAttachment.create": viewerMutation({
    type: "EnvelopeAttachment",
    input: ZCreateEnvelopeAttachmentInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, envelopeId, data } = input;

      const attachment = await createAttachment({
        envelopeId,
        teamId,
        userId: viewer.id,
        data,
      });

      return await readRecord(
        ctx,
        envelopeAttachmentDataView,
        toEnvelopeAttachmentRecord(attachment),
        selection,
      );
    },
  }),

  "envelopeAttachment.delete": viewerMutation({
    type: "EnvelopeAttachment",
    input: ZDeleteEnvelopeAttachmentInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, id } = input;

      await deleteAttachment({
        id,
        userId: viewer.id,
        teamId,
      });

      return await readRecord(
        ctx,
        deletedEnvelopeAttachmentDataView,
        {
          id,
        },
        selection,
      );
    },
  }),
};

export const answerWithEnvelope = async (
  ctx: FateContext,
  viewer: SessionUser,
  id: string,
  selection: FateSelection,
) => {
  const envelope = await loadEnvelopeRecord({
    viewer,
    id,
    withAttachments: isSelected(selection, "attachments"),
    withFieldSignatures: isSelected(selection, "fieldSignatures"),
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope could not be found",
    });
  }

  return await readRecord(ctx, envelopeDataView, envelope, selection);
};

const isSelected = (selection: FateSelection, field: string) =>
  selection.select.some((path) => path === field || path.startsWith(`${field}.`));

/**
 * Deletes or cancels each document the viewer may reach in the team, ten at a time, as tRPC's bulk procedures did.
 * Templates and envelopes the viewer may not reach are not attempted and count as failed.
 */
const runOnDocuments = async ({
  viewer,
  teamId,
  envelopeIds,
  action,
  run,
}: {
  viewer: SessionUser;
  teamId: number;
  envelopeIds: Array<string>;
  action: "delete" | "cancel";
  run: (envelopeId: string) => Promise<void>;
}): Promise<EnvelopeBulkResultRecord> => {
  const { envelopeWhere } = await getMultipleEnvelopeWhere({
    ids: {
      type: "envelopeId",
      ids: envelopeIds,
    },
    userId: viewer.id,
    teamId,
    type: EnvelopeType.DOCUMENT,
  });

  const reachable = await db.query.envelopes.findMany({
    where: envelopeWhere,
    columns: {
      id: true,
    },
  });

  const results = await pMap(
    reachable,
    async ({ id: envelopeId }) => {
      try {
        await run(envelopeId);

        return {
          success: true,
          envelopeId,
        };
      } catch (error) {
        logger.warn(
          {
            envelopeId,
            error,
          },
          `Failed to ${action} envelope during bulk ${action}`,
        );

        return {
          success: false,
          envelopeId,
        };
      }
    },
    {
      concurrency: 10,
      stopOnError: false,
    },
  );

  const attemptedIds = new Set(reachable.map((envelope) => envelope.id));

  return {
    id: crypto.randomUUID(),
    count: results.filter((result) => result.success).length,
    failedIds: [
      ...results.filter((result) => !result.success).map((result) => result.envelopeId),
      ...envelopeIds.filter((id) => !attemptedIds.has(id)),
    ],
  };
};
