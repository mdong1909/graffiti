import { PDF_SIZE_A4_72PPI } from "@graffiti/shared/constants/pdf.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { asc } from "drizzle-orm";

import { db } from "../../../db/client";
import { recipients } from "../../../db/schema/index";
import { generateAuditLogPdf } from "../../tools/esignature/pdf/generate-audit-log-pdf.server";
import { unsafeBuildEnvelopeIdCondition } from "./build-envelope-id-condition";

/**
 * Any document's audit log as a PDF, for admins. Unsafe: it checks no access.
 */
export const adminGenerateAuditLogPdf = async ({ envelopeId }: { envelopeId: string }) => {
  const envelope = await db.query.envelopes.findFirst({
    where: unsafeBuildEnvelopeIdCondition(
      {
        type: "envelopeId",
        id: envelopeId,
      },
      EnvelopeType.DOCUMENT,
    ),
    with: {
      documentMeta: true,
      envelopeItems: true,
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
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope not found",
    });
  }

  const auditLogPdf = await generateAuditLogPdf({
    envelope,
    recipients: envelope.recipients,
    fields: envelope.fields,
    envelopeOwner: {
      email: envelope.user.email,
      name: envelope.user.name || "",
    },
    envelopeItems: envelope.envelopeItems.map((item) => item.title),
    pageWidth: PDF_SIZE_A4_72PPI.width,
    pageHeight: PDF_SIZE_A4_72PPI.height,
  });

  return {
    pdf: await auditLogPdf.save(),
    envelopeTitle: envelope.title,
  };
};
