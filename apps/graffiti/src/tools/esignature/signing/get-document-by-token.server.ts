import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { TDocumentAuthMethods } from "@graffiti/shared/types/document-auth.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, recipients } from "../../../../db/schema/index";
import { assertSenderNotDisabled } from "../../../server/user/assert-user-not-disabled";
import { isRecipientAuthorized } from "./is-recipient-authorized.server";

export interface GetDocumentAndSenderByTokenOptions {
  token: string;
  userId?: number;
  accessAuth?: TDocumentAuthMethods;

  /**
   * Whether we enforce the access requirement.
   *
   * Defaults to true.
   */
  requireAccessAuth?: boolean;
}

export const getDocumentAndSenderByToken = async ({
  token,
  userId,
  accessAuth,
  requireAccessAuth = true,
}: GetDocumentAndSenderByTokenOptions) => {
  if (!token) {
    throw new Error("Missing token");
  }

  const result = await db.query.envelopes.findFirst({
    where: and(
      eq(envelopes.type, EnvelopeType.DOCUMENT),
      inArray(
        envelopes.id,
        db
          .select({ envelopeId: recipients.envelopeId })
          .from(recipients)
          .where(eq(recipients.token, token)),
      ),
    ),
    with: {
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
        },
      },
      documentMeta: true,
      recipients: {
        where: eq(recipients.token, token),
      },
      envelopeItems: {
        columns: {
          id: true,
          title: true,
          order: true,
          envelopeId: true,
          documentDataId: true,
        },
        with: {
          documentData: true,
        },
      },
      team: {
        columns: {
          name: true,
          url: true,
        },
        with: {
          teamEmail: true,
        },
      },
    },
  });

  if (!result) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  const firstDocumentData = result.envelopeItems[0].documentData;

  if (!firstDocumentData) {
    throw new Error("Missing document data");
  }

  const recipient = result.recipients[0];

  // Sanity check, should not be possible.
  if (!recipient) {
    throw new Error("Missing recipient");
  }

  // A finished document outlives its sender's membership, so its recipients can still open it.
  if (!isDocumentCompleted(result.status)) {
    await assertSenderNotDisabled({ userId: result.userId });
  }

  let documentAccessValid = true;

  if (requireAccessAuth) {
    documentAccessValid = await isRecipientAuthorized({
      type: "ACCESS",
      documentAuthOptions: result.authOptions,
      recipient,
      userId,
      authOptions: accessAuth,
    });
  }

  if (!documentAccessValid) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Invalid access values",
    });
  }

  return {
    ...result,
    user: {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
    },
    documentData: firstDocumentData,
    envelopeId: result.id,
  };
};
