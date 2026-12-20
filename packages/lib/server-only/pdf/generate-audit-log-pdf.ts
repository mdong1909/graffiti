import { db } from '@graffiti/db';
import { documentAuditLogs } from '@graffiti/db/schema';
import type { TDocumentAuditLog } from '@graffiti/lib/types/document-audit-logs';
import { PDF } from '@libpdf/core';
import { desc, eq } from 'drizzle-orm';

import { parseDocumentAuditLogData } from '../../utils/document-audit-logs';
import { getOrganisationClaimByTeamId } from '../organisation/get-organisation-claims';
import type { GenerateCertificatePdfOptions } from './generate-certificate-pdf';
import { renderAuditLogs } from './render-audit-logs';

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

  const [organisationClaim, partialAuditLogs] = await Promise.all([
    getOrganisationClaimByTeamId({ teamId: envelope.teamId }),
    getAuditLogs(envelope.id),
  ]);

  const auditLogs: Array<TDocumentAuditLog> = [...additionalAuditLogs, ...partialAuditLogs];

  const auditLogPages = await renderAuditLogs({
    envelope,
    envelopeOwner,
    envelopeItems,
    recipients,
    auditLogs,
    hidePoweredBy: organisationClaim.flags.hidePoweredBy ?? false,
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
