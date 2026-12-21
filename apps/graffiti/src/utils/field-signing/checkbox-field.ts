import { FieldType } from '@graffiti/db/enums';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import type { TFieldCheckbox } from '@graffiti/lib/types/field';
import { parseCheckboxCustomText } from '@graffiti/lib/utils/fields';
import type { TSignEnvelopeFieldValue } from '@graffiti/trpc/server/envelope-router/sign-envelope-field.types';

type HandleCheckboxFieldClickOptions = {
  field: TFieldCheckbox;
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
}: HandleCheckboxFieldClickOptions): Extract<TSignEnvelopeFieldValue, { type: typeof FieldType.CHECKBOX }> => {
  if (field.type !== FieldType.CHECKBOX) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Invalid field type',
    });
  }

  const currentCheckedIndices: Array<number> = field.customText ? parseCheckboxCustomText(field.customText) : [];

  const selectedIndices = currentCheckedIndices.includes(clickedCheckboxIndex)
    ? currentCheckedIndices.filter((index) => index !== clickedCheckboxIndex)
    : [...currentCheckedIndices, clickedCheckboxIndex].sort((a, b) => a - b);

  return {
    type: FieldType.CHECKBOX,
    value: selectedIndices,
  };
};
