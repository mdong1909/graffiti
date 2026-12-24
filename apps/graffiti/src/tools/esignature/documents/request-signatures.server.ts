import { toBuffer } from "@graffiti/server/buffer.ts";
import { normalizePdf } from "@graffiti/server/pdf/normalize-pdf.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { teams } from "../../../../db/schema/index";
import { putPdfFileServerSide } from "../../../server/upload/put-file";
import { readUpload } from "../../files/read-file-pdf.server";
import { createEnvelope } from "./create-envelope.server";
import { canSendInTeam } from "./team-membership.server";
import { discardWorkingCopies } from "./working-copies.server";

type RequestSignaturesOptions = {
  userId: number;
  teamId: number;
  fileId: string;
  requestMetadata: ApiRequestMetadata;
};

/** Starts a draft request for signatures on a file, from signing's own prepared copy of its upload. */
export const requestSignatures = async ({
  userId,
  teamId,
  fileId,
  requestMetadata,
}: RequestSignaturesOptions) => {
  // `createEnvelope` asks again. This keeps anyone else from having the PDF read and stored.
  const team = await db.query.teams.findFirst({
    where: and(eq(teams.id, teamId), canSendInTeam(userId)),
    columns: {
      id: true,
    },
  });
  const upload = team && (await readUpload(teamId, fileId));

  if (!upload) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "File not found",
    });
  }

  const { pdf } = await normalizePdf(toBuffer(upload.bytes), {
    flattenForm: true,
  });

  const { documentData } = await putPdfFileServerSide({
    name: upload.name,
    type: "application/pdf",
    arrayBuffer: async () => pdf,
  });

  return await createEnvelope({
    userId,
    teamId,
    data: {
      type: EnvelopeType.DOCUMENT,
      title: upload.name,
      envelopeItems: [
        {
          title: upload.name,
          documentDataId: documentData.id,
          file: {
            fileId,
          },
        },
      ],
    },
    requestMetadata,
  }).catch(async (error: unknown) => {
    await discardWorkingCopies([documentData.id]);

    throw error;
  });
};
