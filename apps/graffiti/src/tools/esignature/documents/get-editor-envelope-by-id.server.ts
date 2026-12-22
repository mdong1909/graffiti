import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { asc } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems, recipients } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";

export type GetEditorEnvelopeByIdOptions = {
  id: EnvelopeIdOptions;

  /**
   * The validated team ID.
   */
  userId: number;

  /**
   * The unvalidated team ID.
   */
  teamId: number;

  /**
   * The type of envelope to get.
   *
   * Set to null to bypass check.
   */
  type: EnvelopeType | null;
};

export const getEditorEnvelopeById = async ({
  id,
  userId,
  teamId,
  type,
}: GetEditorEnvelopeByIdOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    userId,
    teamId,
    type,
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    with: {
      envelopeItems: {
        with: {
          documentData: true,
        },
        orderBy: asc(envelopeItems.order),
      },
      folder: true,
      documentMeta: true,
      user: {
        columns: {
          id: true,
          name: true,
          email: true,
        },
      },
      recipients: {
        orderBy: asc(recipients.id),
      },
      fields: true,
      contents: true,
      team: {
        columns: {
          id: true,
          url: true,
          teamId: true,
        },
      },
      envelopeAttachments: {
        columns: {
          id: true,
          type: true,
          label: true,
          data: true,
        },
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope could not be found",
    });
  }

  return {
    ...envelope,
    attachments: envelope.envelopeAttachments,
    user: {
      id: envelope.user.id,
      name: envelope.user.name || "",
      email: envelope.user.email,
    },
  };
};
