import { PDF_SIZE_A4_72PPI } from "@graffiti/shared/constants/pdf.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { and, eq } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "../documents/get-envelope-by-id.server";
import { generateCertificatePdf } from "../pdf/generate-certificate-pdf.server";

type EnvelopePdfOptions = {
  userId: number;
  teamId: number;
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
  teamId,
  envelopeId,
}: EnvelopePdfOptions): Promise<EnvelopePdf> => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    type: EnvelopeType.DOCUMENT,
    userId,
    teamId,
    permission: "esignature.view",
  });

  return await generateCertificateOf(envelopeWhere);
};

/** Any document's signing certificate, for admins. Unsafe: it checks no access. */
export const UNSAFE_generateAnyCertificatePdf = async (envelopeId: string) =>
  await generateCertificateOf(
    and(eq(envelopes.id, envelopeId), eq(envelopes.type, EnvelopeType.DOCUMENT)),
  );

const generateCertificateOf = async (envelopeWhere: SQL | undefined): Promise<EnvelopePdf> => {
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
