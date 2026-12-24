import { z } from "zod";

import { AppError, AppErrorCode } from "../errors/app-error.ts";
import { DocumentStatus } from "../records/enums.ts";
import type { Envelope } from "../records/rows.ts";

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
 * Validates an envelope ID and builds the query for it.
 *
 * This is UNSAFE because does not validate access.
 */
export const unsafeBuildEnvelopeIdQuery = (options: EnvelopeIdOptions) => {
  const parsed = ZEnvelopeIdSchema.safeParse(options.id);

  if (!parsed.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "Invalid envelope ID",
    });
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
export const unsafeBuildEnvelopeIdsQuery = (options: EnvelopeIdsOptions) => {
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

  return {
    id: { in: validatedIds },
  };
};

/**
 * Whether what people sign can still change: files, signers, fields, attachments and signing settings.
 * The server refuses the rest (`lockDraftEnvelope`).
 */
export const isEnvelopeEditable = ({ status }: Pick<Envelope, "status">) =>
  status === DocumentStatus.DRAFT;

export const removePdfExtension = (fileName: string) => {
  return fileName.replace(/\.pdf$/i, "");
};

type CopiedEnvelopeItemTitleOptions = {
  customTitle?: string;
  itemTitle: string;
  envelopeTitle: string;
};

/**
 * PDF and envelope titles may carry `.pdf`, which is stripped so files aren't named
 * `title.pdf.pdf`. A custom title is used as given. If everything strips to empty, the envelope
 * title is kept as-is rather than leaving the item untitled.
 */
export const getCopiedEnvelopeItemTitle = ({
  customTitle,
  itemTitle,
  envelopeTitle,
}: CopiedEnvelopeItemTitleOptions) => {
  const title =
    customTitle?.trim() ||
    removePdfExtension(itemTitle).trim() ||
    removePdfExtension(envelopeTitle).trim();

  return title || envelopeTitle;
};
