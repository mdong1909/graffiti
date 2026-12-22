import {
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type { FindResultResponse } from "@graffiti/shared/types/search-params.ts";
import { and, desc, eq, exists, isNull, ne, notExists, or, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { envelopes, recipients, users } from "../../../db/schema/index";

export type AdminUnsealedDocument = {
  id: string;
  title: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  userId: number;
  teamId: number;
  ownerName: string | null;
  ownerEmail: string;
  lastSignedAt: Date | null;
};

export type AdminFindUnsealedDocumentsOptions = {
  page?: number;
  perPage?: number;
};

export const adminFindUnsealedDocuments = async ({
  page = 1,
  perPage = 20,
}: AdminFindUnsealedDocumentsOptions): Promise<
  FindResultResponse<Array<AdminUnsealedDocument>>
> => {
  const offset = Math.max(page - 1, 0) * perPage;

  const hasRecipient = exists(
    db
      .select({ id: recipients.id })
      .from(recipients)
      .where(eq(recipients.envelopeId, envelopes.id)),
  );

  // Case 1: All recipients are either SIGNED or CC.
  const hasNoUnsignedNonCcRecipient = notExists(
    db
      .select({ id: recipients.id })
      .from(recipients)
      .where(
        and(
          eq(recipients.envelopeId, envelopes.id),
          ne(recipients.signingStatus, SigningStatus.SIGNED),
          ne(recipients.role, RecipientRole.CC),
        ),
      ),
  );

  // Case 2: Any recipient has rejected.
  const hasRejectedRecipient = exists(
    db
      .select({ id: recipients.id })
      .from(recipients)
      .where(
        and(
          eq(recipients.envelopeId, envelopes.id),
          eq(recipients.signingStatus, SigningStatus.REJECTED),
        ),
      ),
  );

  const where = and(
    eq(envelopes.status, DocumentStatus.PENDING),
    eq(envelopes.type, EnvelopeType.DOCUMENT),
    isNull(envelopes.deletedAt),
    // Must have at least one recipient.
    hasRecipient,
    // Document is ready to seal: all recipients are SIGNED/CC, or any recipient REJECTED.
    or(hasNoUnsignedNonCcRecipient, hasRejectedRecipient),
  );

  const [data, count] = await Promise.all([
    db
      .select({
        id: envelopes.id,
        title: envelopes.title,
        status: envelopes.status,
        createdAt: envelopes.createdAt,
        updatedAt: envelopes.updatedAt,
        userId: envelopes.userId,
        teamId: envelopes.teamId,
        ownerName: users.name,
        ownerEmail: users.email,
        lastSignedAt: sql<string | null>`(
          select max(${recipients.signedAt})
          from ${recipients}
          where ${recipients.envelopeId} = ${envelopes.id}
        )`.mapWith((value: string | null) =>
          value ? new Date(`${value.replace(" ", "T")}Z`) : null,
        ),
      })
      .from(envelopes)
      .innerJoin(users, eq(users.id, envelopes.userId))
      .where(where)
      .orderBy(desc(envelopes.createdAt))
      .limit(perPage)
      .offset(offset),
    db.$count(envelopes, where),
  ]);

  return {
    data: data satisfies Array<AdminUnsealedDocument>,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  };
};
