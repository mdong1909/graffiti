import { DEFAULT_DOCUMENT_TIME_ZONE } from "../constants/time-zones.ts";
import { DocumentDistributionMethod, DocumentStatus } from "../records/enums.ts";
import type { DocumentMeta, Envelope, TeamGlobalSettings } from "../records/rows.ts";
import { resolveSigningOrder } from "../signature-level/resolve-signing-order.ts";

export const isDocumentCompleted = (document: Pick<Envelope, "status"> | DocumentStatus) => {
  const status = typeof document === "string" ? document : document.status;

  return (
    status === DocumentStatus.COMPLETED ||
    status === DocumentStatus.REJECTED ||
    status === DocumentStatus.CANCELLED
  );
};

/** Whether recipients are emailed, rather than given their links by the sender. */
export const isSentByEmail = (documentMeta?: Pick<DocumentMeta, "distributionMethod"> | null) =>
  documentMeta?.distributionMethod !== DocumentDistributionMethod.NONE;

/**
 * Extracts the derived document meta which should be used when creating a document
 * from scratch, or from a template.
 *
 * Uses the following, the lower number overrides the higher number:
 * 1. Team settings
 * 2. Meta overrides
 *
 * @param settings - The team settings.
 * @param overrideMeta - The meta to override the settings with.
 * @param signatureLevel - The envelope's resolved signature level, so TSP
 *   envelopes get the `SEQUENTIAL` default and refuse an explicit `PARALLEL`.
 * @returns The derived document meta.
 */
export const extractDerivedDocumentMeta = (
  settings: Omit<TeamGlobalSettings, "id">,
  overrideMeta: Partial<DocumentMeta> | undefined | null,
  signatureLevel: string,
) => {
  const meta = overrideMeta ?? {};

  // Note: If you update this you will also need to update `create-document-from-template.ts`
  // since there is custom work there which allows 3 overrides.
  return {
    language: meta.language || settings.documentLanguage,
    timezone: meta.timezone || settings.documentTimezone || DEFAULT_DOCUMENT_TIME_ZONE,
    dateFormat: meta.dateFormat || settings.documentDateFormat,
    message: meta.message || null,

    signingOrder: resolveSigningOrder({ signatureLevel, requested: meta.signingOrder }),
    allowDictateNextSigner: meta.allowDictateNextSigner ?? false,
    distributionMethod: meta.distributionMethod || DocumentDistributionMethod.EMAIL, // Todo: Make this a setting.
  } satisfies Omit<DocumentMeta, "id">;
};
