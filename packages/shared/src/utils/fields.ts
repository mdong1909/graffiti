import { z } from "zod";

import { AppError, AppErrorCode } from "../errors/app-error.ts";
import { FieldType } from "../records/enums.ts";

/**
 * Routes which check a list of fields and then write each entry would check both entries of a
 * duplicate but store only the last.
 */
export const assertFieldIdsUnique = (fields: Array<{ id?: string | null }>) => {
  const ids = fields.flatMap((field) => (typeof field.id === "string" ? [field.id] : []));

  const duplicateIds = new Set(ids.filter((id, index) => ids.indexOf(id) !== index));

  if (duplicateIds.size > 0) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Fields listed more than once: ${Array.from(duplicateIds).join(", ")}`,
    });
  }
};

export const assertRecipientIdsUnique = (recipients: Array<{ id?: number | null }>) => {
  const ids = recipients.flatMap((recipient) =>
    typeof recipient.id === "number" ? [recipient.id] : [],
  );

  const duplicateIds = new Set(ids.filter((id, index) => ids.indexOf(id) !== index));

  if (duplicateIds.size > 0) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Recipients listed more than once: ${Array.from(duplicateIds).join(", ")}`,
    });
  }
};

export const parseCheckboxCustomText = (customText: string): Array<number> => {
  if (!customText) {
    return [];
  }

  return z.array(z.number()).parse(JSON.parse(customText));
};

export const toCheckboxCustomText = (checkedValues: Array<number>): string => {
  return JSON.stringify(checkedValues);
};

export const toRadioCustomText = (value: number): string => {
  return value.toString();
};

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  [FieldType.TEXT]: "Text",
  [FieldType.CHECKBOX]: "Checkbox",
  [FieldType.RADIO]: "Radio",
  [FieldType.DROPDOWN]: "Select Option",
  [FieldType.SIGNATURE]: "Signature",
  [FieldType.FREE_SIGNATURE]: "Free Signature",
  [FieldType.INITIALS]: "Initials",
  [FieldType.NAME]: "Name",
  [FieldType.NUMBER]: "Number",
  [FieldType.DATE]: "Date",
  [FieldType.EMAIL]: "Email",
};
