import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";

import { db } from "../../../db/client";
import { unsafeBuildEnvelopeIdCondition } from "./build-envelope-id-condition";

export type unsafeGetEntireEnvelopeOptions = {
  id: EnvelopeIdOptions;
  type: EnvelopeType;
};

/**
 * An unauthenticated function that returns the whole envelope
 */
export const unsafeGetEntireEnvelope = async ({ id, type }: unsafeGetEntireEnvelopeOptions) => {
  const envelope = await db.query.envelopes.findFirst({
    where: unsafeBuildEnvelopeIdCondition(id, type),
    with: {
      documentMeta: true,
      user: {
        columns: {
          id: true,
          name: true,
          email: true,
        },
      },
      recipients: {
        with: {
          fields: {
            with: {
              signature: true,
            },
          },
        },
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope not found",
    });
  }

  return envelope;
};
