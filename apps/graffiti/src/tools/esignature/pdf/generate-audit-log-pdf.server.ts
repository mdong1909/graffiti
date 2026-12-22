import { renderAuditLogs } from "@graffiti/server/pdf/render-audit-logs.ts";
import type { TDocumentAuditLog } from "@graffiti/shared/types/document-audit-logs.ts";
import { parseDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { PDF } from "@libpdf/core";
import { desc, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentAuditLogs } from "../../../../db/schema/index";
import type { GenerateCertificatePdfOptions } from "./generate-certificate-pdf.server";

type GenerateAuditLogPdfOptions = GenerateCertificatePdfOptions & {
  envelopeItems: Array<string>;
  additionalAuditLogs?: Array<TDocumentAuditLog>;
};

export const generateAuditLogPdf = async (options: GenerateAuditLogPdfOptions) => {
  const {
    envelope,
    envelopeOwner,
    envelopeItems,
    recipients,
    pageWidth,
    pageHeight,
    additionalAuditLogs = [],
  } = options;

  const partialAuditLogs = await getAuditLogs(envelope.id);

  const auditLogs: Array<TDocumentAuditLog> = [...additionalAuditLogs, ...partialAuditLogs];

  const auditLogPages = await renderAuditLogs({
    envelope,
    envelopeOwner,
    envelopeItems,
    recipients,
    auditLogs,
    pageWidth,
    pageHeight,
  });

  return await PDF.merge(auditLogPages, {
    includeAnnotations: true,
  });
};

const getAuditLogs = async (envelopeId: string) => {
  const auditLogs = await db
    .select()
    .from(documentAuditLogs)
    .where(eq(documentAuditLogs.envelopeId, envelopeId))
    .orderBy(desc(documentAuditLogs.createdAt));

  return auditLogs.map((auditLog) => parseDocumentAuditLogData(auditLog));
};
