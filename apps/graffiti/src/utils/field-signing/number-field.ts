import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { TFieldNumber } from "@graffiti/shared/types/field.ts";
import type { TSignEnvelopeFieldValue } from "@graffiti/shared/types/signing/sign-envelope-field.ts";

import { SignFieldNumberDialog } from "~/components/dialogs/sign-field-number-dialog";

type HandleNumberFieldClickOptions = {
  field: TFieldNumber;
  number: string | null;
};

export const handleNumberFieldClick = async (
  options: HandleNumberFieldClickOptions,
): Promise<Extract<TSignEnvelopeFieldValue, { type: typeof FieldType.NUMBER }> | null> => {
  const { field, number } = options;

  if (field.type !== FieldType.NUMBER) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Invalid field type",
    });
  }

  if (field.inserted) {
    return {
      type: FieldType.NUMBER,
      value: null,
    };
  }

  let numberToInsert = number;

  if (!numberToInsert) {
    numberToInsert = await SignFieldNumberDialog.call({
      fieldMeta: field.fieldMeta,
    });
  }

  if (!numberToInsert) {
    return null;
  }

  return {
    type: FieldType.NUMBER,
    value: numberToInsert,
  };
};
