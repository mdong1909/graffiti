import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import type { TSignEnvelopeFieldValue } from "@graffiti/shared/types/signing/sign-envelope-field.ts";
import { parseCheckboxCustomText } from "@graffiti/shared/utils/fields.ts";

type HandleCheckboxFieldClickOptions = {
  field: Pick<Field, "type" | "customText">;
  clickedCheckboxIndex: number;
};

/**
 * Resolves the values to sign when a checkbox option is clicked.
 *
 * The option is simply toggled. Validation rules are not enforced here, they are
 * enforced when the recipient completes the document.
 */
export const handleCheckboxFieldClick = ({
  field,
  clickedCheckboxIndex,
}: HandleCheckboxFieldClickOptions): Extract<
  TSignEnvelopeFieldValue,
  { type: typeof FieldType.CHECKBOX }
> => {
  if (field.type !== FieldType.CHECKBOX) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Invalid field type",
    });
  }

  const currentCheckedIndices: Array<number> = field.customText
    ? parseCheckboxCustomText(field.customText)
    : [];

  const selectedIndices = currentCheckedIndices.includes(clickedCheckboxIndex)
    ? currentCheckedIndices.filter((index) => index !== clickedCheckboxIndex)
    : [...currentCheckedIndices, clickedCheckboxIndex].sort((a, b) => a - b);

  return {
    type: FieldType.CHECKBOX,
    value: selectedIndices,
  };
};
