import { asc } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { recipients } from '@graffiti/db/schema';
import { PDF_SIZE_A4_72PPI } from '@graffiti/lib/constants/pdf';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { unsafeBuildEnvelopeIdCondition } from '@graffiti/lib/server-only/admin/build-envelope-id-condition';
import { generateAuditLogPdf } from '@graffiti/lib/server-only/pdf/generate-audit-log-pdf';

import { adminProcedure } from '../trpc';
import {
  ZAdminDownloadDocumentAuditLogsRequestSchema,
  ZAdminDownloadDocumentAuditLogsResponseSchema,
} from './download-document-audit-logs.types';

export const downloadDocumentAuditLogsRoute = adminProcedure
  .input(ZAdminDownloadDocumentAuditLogsRequestSchema)
  .output(ZAdminDownloadDocumentAuditLogsResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { envelopeId } = input;

    ctx.logger.info({
      input: {
        envelopeId,
      },
    });

    const envelope = await db.query.envelopes.findFirst({
      where: unsafeBuildEnvelopeIdCondition(
        {
          type: 'envelopeId',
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
        message: 'Envelope not found',
      });
    }

    const auditLogPdf = await generateAuditLogPdf({
      envelope,
      recipients: envelope.recipients,
      fields: envelope.fields,
      envelopeOwner: {
        email: envelope.user.email,
        name: envelope.user.name || '',
      },
      envelopeItems: envelope.envelopeItems.map((item) => item.title),
      pageWidth: PDF_SIZE_A4_72PPI.width,
      pageHeight: PDF_SIZE_A4_72PPI.height,
    });

    const result = await auditLogPdf.save();

    const base64 = Buffer.from(result).toString('base64');

    return {
      data: base64,
      envelopeTitle: envelope.title,
    };
  });
