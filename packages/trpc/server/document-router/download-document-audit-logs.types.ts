import { z } from 'zod';

export const ZDownloadDocumentAuditLogsRequestSchema = z.object({
  envelopeId: z.string(),
});

export const ZDownloadDocumentAuditLogsResponseSchema = z.object({
  data: z.string(),
  envelopeTitle: z.string(),
});
