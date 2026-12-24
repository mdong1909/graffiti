import { sortBy, unique } from "remeda";

import { validateCheckboxLength } from "../advanced-fields-validation/validate-checkbox.ts";
import { checkboxValidationSigns } from "../constants/advanced-field-settings.ts";
import { AppError, AppErrorCode } from "../errors/app-error.ts";
import { FieldType } from "../records/enums.ts";
import type { EnvelopeItem, Field } from "../records/rows.ts";
import { ZCheckboxFieldMeta } from "../types/field-meta.ts";
import { isRequiredField } from "./advanced-fields-helpers.ts";
import { parseCheckboxCustomText } from "./fields.ts";

type CheckboxValidationRule = (typeof checkboxValidationSigns)[number]["value"];

type EnvelopeItemOrder = Pick<EnvelopeItem, "id" | "order">;

/**
 * Why a filled in field is not valid.
 */
type FieldValidationError = {
  type: "CHECKBOX_LENGTH";
  validationRule: CheckboxValidationRule;
  validationLength: number;
  selectedCount: number;
};

/**
 * A field the recipient has to act on before they can complete.
 */
export type PendingField = {
  field: Field;
  /**
   * Set when the field is filled in but breaks its rule, and null when it is still empty.
   */
  validationError: FieldValidationError | null;
};

/**
 * The fields which still require action from the recipient, in document order: the required
 * ones left empty, and any filled in one which breaks its rule, optional or not.
 */
export const getPendingFields = (
  fields: Array<Field>,
  envelopeItems: Array<EnvelopeItemOrder> = [],
): Array<PendingField> =>
  sortFieldsByAttributes(fields, envelopeItems).flatMap((field): Array<PendingField> => {
    if (!field.inserted) {
      return isRequiredField(field) ? [{ field, validationError: null }] : [];
    }

    const validationError = resolveFieldValidationError(field);

    return validationError ? [{ field, validationError }] : [];
  });

/**
 * Every field still to be filled in, optional or not.
 */
export const getRemainingFields = (fields: Array<Field>): Array<Field> =>
  fields.filter((field) => !field.inserted || resolveFieldValidationError(field) !== null);

/**
 * Only checkboxes carry a rule which can be broken after they are filled in.
 */
const resolveFieldValidationError = (field: Field): FieldValidationError | null => {
  if (field.type !== FieldType.CHECKBOX) {
    return null;
  }

  const parsedFieldMeta = ZCheckboxFieldMeta.safeParse(field.fieldMeta);

  if (!parsedFieldMeta.success) {
    return null;
  }

  const { validationRule, validationLength } = parsedFieldMeta.data;

  if (!validationRule || !validationLength) {
    return null;
  }

  const checkboxValidationRule = checkboxValidationSigns.find(
    (sign) => sign.label === validationRule,
  );

  if (!checkboxValidationRule) {
    return null;
  }

  const selectedCount = unique(parseCheckboxCustomText(field.customText)).length;

  if (validateCheckboxLength(selectedCount, checkboxValidationRule.value, validationLength)) {
    return null;
  }

  return {
    type: "CHECKBOX_LENGTH",
    validationRule: checkboxValidationRule.value,
    validationLength,
    selectedCount,
  };
};

const sortFieldsByAttributes = (
  fields: Array<Field>,
  envelopeItems: Array<EnvelopeItemOrder>,
): Array<Field> => {
  return sortBy(
    fields,
    (field) =>
      envelopeItems.find((envelopeItem) => envelopeItem.id === field.envelopeItemId)?.order ?? 0,
    (field) => field.page,
    (field) => Number(field.positionY),
    (field) => Number(field.positionX),
  );
};

/**
 * Whether the fields stop their recipients completing the document.
 */
export const hasIncompleteFields = (fields: Array<Field>): boolean =>
  getPendingFields(fields).length > 0;

type AssertRecipientFieldsCompleteOptions = {
  recipientId: number;
  fields: Array<Field>;
};

/**
 * Throws if the recipient's fields stop them completing the document.
 */
export const assertRecipientFieldsComplete = ({
  recipientId,
  fields,
}: AssertRecipientFieldsCompleteOptions): void => {
  if (hasIncompleteFields(fields)) {
    throw new AppError(AppErrorCode.RECIPIENT_HAS_UNSIGNED_FIELDS, {
      message: `Recipient ${recipientId} has unsigned fields`,
      statusCode: 400,
    });
  }
};
