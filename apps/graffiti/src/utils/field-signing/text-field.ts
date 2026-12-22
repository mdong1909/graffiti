import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { TFieldText } from "@graffiti/shared/types/field.ts";
import type { TSignEnvelopeFieldValue } from "@graffiti/shared/types/signing/sign-envelope-field.ts";

import { SignFieldTextDialog } from "~/components/dialogs/sign-field-text-dialog";

type HandleTextFieldClickOptions = {
  field: TFieldText;
  text: string | null;
};

export const handleTextFieldClick = async (
  options: HandleTextFieldClickOptions,
): Promise<Extract<TSignEnvelopeFieldValue, { type: typeof FieldType.TEXT }> | null> => {
  const { field, text } = options;

  if (field.type !== FieldType.TEXT) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Invalid field type",
    });
  }

  if (text && !field.inserted) {
    return {
      type: FieldType.TEXT,
      value: text,
    };
  }

  // Inserted fields reopen the dialog with their current text so it can be edited or removed.
  const result = await SignFieldTextDialog.call({
    fieldMeta: field.fieldMeta,
    insertedText: field.inserted ? field.customText : undefined,
  });

  if (!result) {
    return null;
  }

  if (result.action === "remove") {
    return {
      type: FieldType.TEXT,
      value: null,
    };
  }

  // Avoid re-signing the field when the text has not changed.
  if (field.inserted && result.text === field.customText) {
    return null;
  }

  return {
    type: FieldType.TEXT,
    value: result.text,
  };
};
