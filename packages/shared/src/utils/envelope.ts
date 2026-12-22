import { match } from "ts-pattern";
import { z } from "zod";

import { AppError, AppErrorCode } from "../errors/app-error.ts";
import {
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "../records/enums.ts";
import type { Envelope, Recipient } from "../records/rows.ts";

const ZEnvelopeIdSchema = z.string().regex(/^envelope_.{2,}$/);

const MAX_ENVELOPE_IDS_PER_REQUEST = 20;

export type EnvelopeIdOptions = {
  type: "envelopeId";
  id: string;
};

export type EnvelopeIdsOptions = {
  type: "envelopeId";
  ids: Array<string>;
};

/**
 * Validates an envelope ID and builds the query for ID and TYPE.
 *
 * This is UNSAFE because does not validate access.
 */
export const unsafeBuildEnvelopeIdQuery = (
  options: EnvelopeIdOptions,
  expectedEnvelopeType: EnvelopeType | null,
) => {
  const parsed = ZEnvelopeIdSchema.safeParse(options.id);

  if (!parsed.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "Invalid envelope ID",
    });
  }

  if (expectedEnvelopeType) {
    return {
      id: options.id,
      type: expectedEnvelopeType,
    };
  }

  return {
    id: options.id,
  };
};

/**
 * Validates multiple envelope IDs and builds a query filter.
 *
 * This is UNSAFE because it does not validate access, it only validates ID format and builds the query.
 *
 * @throws AppError if any ID is invalid or if the array exceeds the maximum limit
 */
export const unsafeBuildEnvelopeIdsQuery = (
  options: EnvelopeIdsOptions,
  expectedEnvelopeType: EnvelopeType | null,
) => {
  if (!options.ids || options.ids.length === 0) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "At least one ID is required",
    });
  }

  if (options.ids.length > MAX_ENVELOPE_IDS_PER_REQUEST) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: `Cannot request more than ${MAX_ENVELOPE_IDS_PER_REQUEST} envelopes at once`,
    });
  }

  const validatedIds: Array<string> = [];

  for (const id of options.ids) {
    const parsed = ZEnvelopeIdSchema.safeParse(id);

    if (!parsed.success) {
      throw new AppError(AppErrorCode.INVALID_BODY, {
        message: `Invalid envelope ID: ${id}`,
      });
    }

    validatedIds.push(parsed.data);
  }

  if (expectedEnvelopeType) {
    return {
      id: { in: validatedIds },
      type: expectedEnvelopeType,
    };
  }

  return {
    id: { in: validatedIds },
  };
};

export type EnvelopeItemPermissions = {
  canTitleBeChanged: boolean;
  canFileBeChanged: boolean;
  canOrderBeChanged: boolean;
};

/**
 * Contents are inserted into the PDF when the envelope is sent, so from PENDING
 * onwards the bytes already contain them and the client must not draw them again.
 */
export const areContentsImprinted = (status: DocumentStatus) => {
  return status !== DocumentStatus.DRAFT;
};

export const canContentBeChanged = (envelope: Pick<Envelope, "status">) => {
  return envelope.status === DocumentStatus.DRAFT;
};

export const getEnvelopeItemPermissions = (
  envelope: Pick<Envelope, "completedAt" | "deletedAt" | "type" | "status">,
  recipients: Array<Pick<Recipient, "role" | "signingStatus" | "sendStatus">>,
): EnvelopeItemPermissions => {
  // Always reject completed/rejected/cancelled/deleted envelopes.
  if (
    envelope.completedAt ||
    envelope.deletedAt ||
    envelope.status === DocumentStatus.REJECTED ||
    envelope.status === DocumentStatus.COMPLETED ||
    envelope.status === DocumentStatus.CANCELLED
  ) {
    return {
      canTitleBeChanged: false,
      canFileBeChanged: false,
      canOrderBeChanged: false,
    };
  }

  // Templates can always be modified.
  if (envelope.type === EnvelopeType.TEMPLATE) {
    return {
      canTitleBeChanged: true,
      canFileBeChanged: true,
      canOrderBeChanged: true,
    };
  }

  const hasActiveRecipients = recipients.some(
    (recipient) =>
      recipient.role !== RecipientRole.CC &&
      (recipient.signingStatus === SigningStatus.SIGNED ||
        recipient.signingStatus === SigningStatus.REJECTED ||
        recipient.sendStatus === SendStatus.SENT),
  );

  return match(envelope.status)
    .with(DocumentStatus.DRAFT, () => ({
      canTitleBeChanged: true,
      canFileBeChanged: true,
      canOrderBeChanged: true,
    }))
    .with(DocumentStatus.PENDING, () => ({
      canTitleBeChanged: true,
      canFileBeChanged: false,
      canOrderBeChanged: !hasActiveRecipients, // Only allow order changes if no active recipients.
    }))
    .exhaustive();
};

export const removePdfExtension = (fileName: string) => {
  return fileName.replace(/\.pdf$/i, "");
};

type CopiedEnvelopeItemTitleOptions = {
  customTitle?: string;
  templateItemTitle: string;
  envelopeTitle: string;
};

/**
 * Template and envelope titles may carry `.pdf`, which is stripped so files aren't named
 * `title.pdf.pdf`. A custom title is used as given. If everything strips to empty, the envelope
 * title is kept as-is rather than leaving the item untitled.
 */
export const getCopiedEnvelopeItemTitle = ({
  customTitle,
  templateItemTitle,
  envelopeTitle,
}: CopiedEnvelopeItemTitleOptions) => {
  const title =
    customTitle?.trim() ||
    removePdfExtension(templateItemTitle).trim() ||
    removePdfExtension(envelopeTitle).trim();

  return title || envelopeTitle;
};
