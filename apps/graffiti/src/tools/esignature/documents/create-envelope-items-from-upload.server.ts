import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import type { SessionUser } from "@graffiti/shared/types/session-user.ts";
import { getEnvelopeItemPermissions } from "@graffiti/shared/utils/envelope.ts";
import { asc } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems } from "../../../../db/schema/index";
import { UNSAFE_createEnvelopeItems } from "./create-envelope-items.server";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";

type CreateEnvelopeItemsFromUploadOptions = {
  user: SessionUser;
  teamId: number;
  envelopeId: string;
  files: Array<File>;
  metadata: ApiRequestMetadata;
};

/**
 * Adds uploaded PDFs to an envelope the user may reach in the team, as tRPC's `envelope.item.createMany` did: only
 * while its files may change, and within the team's envelope item limit.
 */
export const createEnvelopeItemsFromUpload = async ({
  user,
  teamId,
  envelopeId,
  files,
  metadata,
}: CreateEnvelopeItemsFromUploadOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    type: null,
    userId: user.id,
    teamId,
    permission: "esignature.send",
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    with: {
      recipients: true,
      envelopeItems: {
        orderBy: asc(envelopeItems.order),
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope not found",
    });
  }

  const { canFileBeChanged } = getEnvelopeItemPermissions(envelope, envelope.recipients);

  if (!canFileBeChanged) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Envelope item is not editable",
    });
  }

  const result = await UNSAFE_createEnvelopeItems({
    files: files.map((file) => ({
      file,
    })),
    envelope,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    apiRequestMetadata: metadata,
  });

  return result;
};
