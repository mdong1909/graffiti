import { z } from 'zod';

export const ZAdminDownloadDocumentAuditLogsRequestSchema = z.object({
  envelopeId: z.string(),
});

export const ZAdminDownloadDocumentAuditLogsResponseSchema = z.object({
  data: z.string(),
  envelopeTitle: z.string(),
});
