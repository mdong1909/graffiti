import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { TFieldEmail } from "@graffiti/shared/types/field.ts";
import type { TSignEnvelopeFieldValue } from "@graffiti/shared/types/signing/sign-envelope-field.ts";

import { SignFieldEmailDialog } from "~/components/dialogs/sign-field-email-dialog";

type HandleEmailFieldClickOptions = {
  field: TFieldEmail;
  email: string | null;
  placeholderEmail: string | null;
};

export const handleEmailFieldClick = async (
  options: HandleEmailFieldClickOptions,
): Promise<Extract<TSignEnvelopeFieldValue, { type: typeof FieldType.EMAIL }> | null> => {
  const { field, email, placeholderEmail } = options;

  if (field.type !== FieldType.EMAIL) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Invalid field type",
    });
  }

  if (field.inserted) {
    return {
      type: FieldType.EMAIL,
      value: null,
    };
  }

  let emailToInsert = email;

  if (!emailToInsert) {
    emailToInsert = await SignFieldEmailDialog.call({
      placeholderEmail,
    });
  }

  if (!emailToInsert) {
    return null;
  }

  return {
    type: FieldType.EMAIL,
    value: emailToInsert,
  };
};
