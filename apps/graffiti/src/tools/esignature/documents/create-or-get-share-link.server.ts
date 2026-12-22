import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { alphaid } from "@graffiti/shared/id.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { match, P } from "ts-pattern";

import { db } from "../../../../db/client";
import { documentShareLinks, recipients, users } from "../../../../db/schema/index";
import { getEnvelopeWhere, unsafeBuildEnvelopeIdCondition } from "./get-envelope-by-id.server";

export type CreateSharingIdOptions =
  | {
      envelopeId: string;
      token: string;
    }
  | {
      envelopeId: string;
      userId: number;
    };

export const createOrGetShareLink = async ({ envelopeId, ...options }: CreateSharingIdOptions) => {
  const envelope = await db.query.envelopes.findFirst({
    where: unsafeBuildEnvelopeIdCondition(
      {
        type: "envelopeId",
        id: envelopeId,
      },
      EnvelopeType.DOCUMENT,
    ),
    columns: {
      id: true,
      teamId: true,
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const email = await match(options)
    .with({ token: P.string }, async ({ token }) => {
      return await db.query.recipients
        .findFirst({
          where: and(eq(recipients.envelopeId, envelope.id), eq(recipients.token, token)),
        })
        .then((recipient) => recipient?.email);
    })
    .with({ userId: P.number }, async ({ userId }) => {
      // Ensure the authenticated user actually has visibility-aware access to the
      // envelope before allowing them to create a share link. The share route does
      // not carry a teamId, so we derive it from the envelope and reuse the canonical
      // visibility check (owner OR team member with sufficient visibility).
      const { envelopeWhere } = await getEnvelopeWhere({
        id: {
          type: "envelopeId",
          id: envelopeId,
        },
        userId,
        teamId: envelope.teamId,
        type: EnvelopeType.DOCUMENT,
      });

      const accessibleEnvelope = await db.query.envelopes.findFirst({
        where: envelopeWhere,
        columns: {
          id: true,
        },
      });

      if (!accessibleEnvelope) {
        throw new AppError(AppErrorCode.NOT_FOUND);
      }

      return await db.query.users
        .findFirst({
          where: eq(users.id, userId),
          columns: {
            email: true,
          },
        })
        .then((user) => user?.email);
    })
    .exhaustive();

  if (!email) {
    throw new Error("Unable to create share link for document with the given email");
  }

  const [shareLink] = await db
    .insert(documentShareLinks)
    .values({
      email,
      envelopeId: envelope.id,
      slug: alphaid(14),
    })
    .onConflictDoUpdate({
      target: [documentShareLinks.envelopeId, documentShareLinks.email],
      set: {
        email,
      },
    })
    .returning();

  return shareLink;
};
