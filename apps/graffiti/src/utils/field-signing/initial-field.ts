import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { TFieldInitials } from "@graffiti/shared/types/field.ts";
import type { TSignEnvelopeFieldValue } from "@graffiti/shared/types/signing/sign-envelope-field.ts";

import { SignFieldInitialsDialog } from "~/components/dialogs/sign-field-initials-dialog";

type HandleInitialsFieldClickOptions = {
  field: TFieldInitials;
  initials: string | null;
};

export const handleInitialsFieldClick = async (
  options: HandleInitialsFieldClickOptions,
): Promise<Extract<TSignEnvelopeFieldValue, { type: typeof FieldType.INITIALS }> | null> => {
  const { field, initials } = options;

  if (field.type !== FieldType.INITIALS) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Invalid field type",
    });
  }

  if (field.inserted) {
    return {
      type: FieldType.INITIALS,
      value: null,
    };
  }

  let initialsToInsert = initials;

  if (!initialsToInsert) {
    initialsToInsert = await SignFieldInitialsDialog.call({});
  }

  if (!initialsToInsert) {
    return null;
  }

  return {
    type: FieldType.INITIALS,
    value: initialsToInsert,
  };
};
