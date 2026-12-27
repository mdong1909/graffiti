import { PDF_SIZE_A4_72PPI } from "@graffiti/shared/constants/pdf.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";

import { db } from "../../../../db/client";
import { getEnvelopeWhere } from "../documents/get-envelope-by-id.server";
import { generateCertificatePdf } from "../pdf/generate-certificate-pdf.server";

type EnvelopePdfOptions = {
  userId: number;
  estateId: number;
  envelopeId: string;
};

type EnvelopePdf = {
  bytes: Uint8Array;
  envelopeTitle: string;
};

/**
 * The signing certificate of a completed or rejected document the user may reach in the team (tRPC's
 * `document.downloadCertificate`).
 */
export const generateEnvelopeCertificatePdf = async ({
  userId,
  estateId,
  envelopeId,
}: EnvelopePdfOptions): Promise<EnvelopePdf> => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    userId,
    estateId,
    permission: "esignature.view",
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    with: {
      recipients: true,
      fields: {
        with: {
          signature: true,
        },
      },
      documentMeta: true,
      user: {
        columns: {
          email: true,
          name: true,
        },
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope not found",
    });
  }

  // A cancelled document was never sealed/completed, so a signing certificate
  // must not be generated for it. REJECTED and COMPLETED keep their prior behavior.
  if (!isDocumentCompleted(envelope.status) || envelope.status === DocumentStatus.CANCELLED) {
    throw new AppError("DOCUMENT_NOT_COMPLETE");
  }

  const certificatePdf = await generateCertificatePdf({
    envelope,
    recipients: envelope.recipients,
    fields: envelope.fields,
    envelopeOwner: {
      email: envelope.user.email,
      name: envelope.user.name || "",
    },
    pageWidth: PDF_SIZE_A4_72PPI.width,
    pageHeight: PDF_SIZE_A4_72PPI.height,
  });

  return {
    bytes: await certificatePdf.save(),
    envelopeTitle: envelope.title,
  };
};
