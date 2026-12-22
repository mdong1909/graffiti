import { renderCertificate } from "@graffiti/server/pdf/render-certificate.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type {
  DocumentMeta,
  Envelope,
  Field,
  Recipient,
  Signature,
} from "@graffiti/shared/records/rows.ts";
import type { TDocumentAuditLogBaseSchema } from "@graffiti/shared/types/document-audit-logs.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";
import { PDF } from "@libpdf/core";
import { prop, sortBy } from "remeda";
import { match } from "ts-pattern";

import { getDocumentCertificateAuditLogs } from "../documents/get-document-certificate-audit-logs.server";

export type GenerateCertificatePdfOptions = {
  /**
   * Note: completedAt is not included since it's not real at this point in time.
   *
   * If we actually need it here in the future, we will need to preserve the
   * completedAt value and pass it to the final `envelope.update` function when
   * the document is initially sealed.
   */
  envelope: Omit<Envelope, "completedAt"> & {
    documentMeta: DocumentMeta;
  };
  envelopeOwner: {
    name: string;
    email: string;
  };
  recipients: Array<Recipient>;
  fields: Array<
    Pick<Field, "id" | "type" | "recipientId"> & {
      signature?: Pick<Signature, "signatureImageAsBase64" | "typedSignature"> | null;
    }
  >;
  pageWidth: number;
  pageHeight: number;
};

export const generateCertificatePdf = async (options: GenerateCertificatePdfOptions) => {
  const { envelope, envelopeOwner, recipients, fields, pageWidth, pageHeight } = options;

  const auditLogs = await getDocumentCertificateAuditLogs({
    envelopeId: envelope.id,
  });

  const payload = {
    recipients: recipients.map((recipient) => {
      const recipientId = recipient.id;

      const signatureField = fields.find(
        (field) => field.recipientId === recipient.id && field.type === FieldType.SIGNATURE,
      );

      const emailSent: TDocumentAuditLogBaseSchema | undefined = auditLogs["EMAIL_SENT"].find(
        (log) => log.type === "EMAIL_SENT" && log.data.recipientId === recipientId,
      );

      const documentSent: TDocumentAuditLogBaseSchema | undefined = auditLogs["DOCUMENT_SENT"].find(
        (log) => log.type === "DOCUMENT_SENT",
      );

      const documentOpened: TDocumentAuditLogBaseSchema | undefined = auditLogs[
        "DOCUMENT_OPENED"
      ].find((log) => log.type === "DOCUMENT_OPENED" && log.data.recipientId === recipientId);

      const documentRecipientCompleted: TDocumentAuditLogBaseSchema | undefined = auditLogs[
        "DOCUMENT_RECIPIENT_COMPLETED"
      ].find(
        (log) =>
          log.type === "DOCUMENT_RECIPIENT_COMPLETED" && log.data.recipientId === recipientId,
      );

      const documentRecipientRejected: TDocumentAuditLogBaseSchema | undefined = auditLogs[
        "DOCUMENT_RECIPIENT_REJECTED"
      ].find(
        (log) => log.type === "DOCUMENT_RECIPIENT_REJECTED" && log.data.recipientId === recipientId,
      );

      const extractedAuthMethods = extractDocumentAuthMethods({
        documentAuth: envelope.authOptions,
        recipientAuth: recipient.authOptions,
      });

      const insertedAuditLogsWithFieldAuth = sortBy(
        auditLogs.DOCUMENT_FIELD_INSERTED.filter(
          (log) => log.data.recipientId === recipient.id && log.data.fieldSecurity,
        ),
        [prop("createdAt"), "desc"],
      );

      // Documents signed while the sender chose how a signature was confirmed recorded it on each field.
      const actionAuthMethod = insertedAuditLogsWithFieldAuth.at(0)?.data?.fieldSecurity?.type;

      const confirmedWith = auditLogs.DOCUMENT_RECIPIENT_COMPLETED.find(
        (log) => log.data.recipientId === recipient.id,
      )?.data.confirmedWith;

      let authLevel = match(confirmedWith ?? actionAuthMethod)
        .with("ACCOUNT", () => "Account Re-Authentication")
        .with("TWO_FACTOR_AUTH", () => "Two-Factor Re-Authentication")
        .with("PASSWORD", () => "Password Re-Authentication")
        .with("PASSKEY", () => "Passkey Re-Authentication")
        .with("EXPLICIT_NONE", () => "Email")
        .with(undefined, () => null)
        .exhaustive();

      if (!authLevel) {
        authLevel = match(extractedAuthMethods.derivedRecipientAccessAuth.at(0))
          .with("ACCOUNT", () => "Account Authentication")
          .with("TWO_FACTOR_AUTH", () => "Two-Factor Authentication")
          .with(undefined, () => "Email")
          .exhaustive();
      }

      return {
        id: recipient.id,
        name: recipient.name,
        email: recipient.email,
        role: recipient.role,
        signingStatus: recipient.signingStatus,
        signatureField,
        rejectionReason: recipient.rejectionReason,
        authLevel,
        logs: {
          emailed: emailSent ?? null,
          sent: documentSent ?? null,
          opened: documentOpened ?? null,
          completed: documentRecipientCompleted ?? null,
          rejected: documentRecipientRejected ?? null,
        },
      };
    }),
    envelopeOwner,
    envelopeId: envelope.id,
    qrToken: envelope.qrToken,
    pageWidth,
    pageHeight,
  };

  const certificatePages = await renderCertificate(payload);

  return await PDF.merge(certificatePages);
};
