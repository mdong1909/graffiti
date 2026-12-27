import { toBuffer } from "@graffiti/server/buffer.ts";
import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import { normalizePdf } from "@graffiti/server/pdf/normalize-pdf.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { estates } from "../../../../db/schema/index";
import { putPdfFileServerSide } from "../../../server/upload/put-file";
import { readUploadedPdf } from "../../files/read-file.server";
import { createEnvelope } from "./create-envelope.server";
import { canSendInTeam } from "./team-membership.server";
import { discardWorkingCopies } from "./working-copies.server";

type RequestSignaturesOptions = {
  userId: number;
  estateId: number;
  fileId: string;
  requestMetadata: ApiRequestMetadata;
};

/** Starts a draft request for signatures on a file, from signing's own prepared copy of its upload. */
export const requestSignatures = async ({
  userId,
  estateId,
  fileId,
  requestMetadata,
}: RequestSignaturesOptions) => {
  // `createEnvelope` asks again. This keeps anyone else from having the PDF read and stored.
  const team = await db.query.estates.findFirst({
    where: and(eq(estates.id, estateId), canSendInTeam(userId)),
    columns: {
      id: true,
    },
  });
  const upload = team && (await readUploadedPdf(estateId, fileId));

  if (!upload) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "File not found",
    });
  }

  const { pdf } = await normalizePdf(toBuffer(upload.bytes));

  const { documentData } = await putPdfFileServerSide({
    name: upload.name,
    type: "application/pdf",
    arrayBuffer: async () => pdf,
  });

  return await createEnvelope({
    userId,
    estateId,
    data: {
      title: upload.name,
      pdf: {
        title: upload.name,
        documentDataId: documentData.id,
        file: {
          fileId,
        },
        sha256: hashBytes(upload.bytes),
      },
    },
    requestMetadata,
  }).catch(async (error: unknown) => {
    await discardWorkingCopies([documentData.id]);

    throw error;
  });
};
