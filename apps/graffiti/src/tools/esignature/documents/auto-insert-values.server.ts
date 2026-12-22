import { validateCheckboxLength } from "@graffiti/shared/advanced-fields-validation/validate-checkbox.ts";
import { checkboxValidationSigns } from "@graffiti/shared/constants/advanced-field-settings.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { Field, Recipient } from "@graffiti/shared/records/rows.ts";
import {
  ZCheckboxFieldMeta,
  ZDropdownFieldMeta,
  ZFieldAndMetaSchema,
  ZNumberFieldMeta,
  ZRadioFieldMeta,
  ZTextFieldMeta,
} from "@graffiti/shared/types/field-meta.ts";
import { groupFieldsByGroupId } from "@graffiti/shared/utils/field-groups.ts";
import { toCheckboxCustomText, toRadioCustomText } from "@graffiti/shared/utils/fields.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";

/**
 * The values to auto insert into a recipient's fields, such as their email or pre-checked
 * options, when the fields are first shown to them.
 *
 * Radio and checkbox fields are resolved as a whole group, since pre-checked options and
 * validation rules count across every field in it. An ungrouped one is a group of one.
 */
export const extractRecipientAutoInsertValues = (
  fields: Array<Field>,
  recipient: Pick<Recipient, "id" | "email">,
): Array<{ fieldId: string; customText: string }> => {
  const autoInsertValues: Array<{ fieldId: string; customText: string }> = [];

  for (const field of fields) {
    // Backup check.
    if (field.recipientId !== recipient.id) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `Mismatch between field recipient ID and passed in recipient ID`,
      });
    }

    // Run for every field, including radio and checkbox, since it also validates the meta.
    const autoInsertValue = extractFieldAutoInsertValues(field, recipient);

    if (autoInsertValue) {
      autoInsertValues.push(autoInsertValue);
    }
  }

  const radioAndCheckboxFields = fields.filter(
    (field) => field.type === FieldType.RADIO || field.type === FieldType.CHECKBOX,
  );

  const radioAndCheckboxGroups = [
    ...groupFieldsByGroupId(radioAndCheckboxFields).values(),
    ...radioAndCheckboxFields.flatMap((field) => (field.groupId ? [] : [[field]])),
  ];

  for (const items of radioAndCheckboxGroups) {
    autoInsertValues.push(...extractGroupedOptionFieldAutoInsertValues(items));
  }

  return autoInsertValues;
};

/**
 * Extracts the auto insertion values for a given field. Radio and checkbox fields are
 * resolved as a group by `extractGroupedOptionFieldAutoInsertValues` instead.
 *
 * If field is not auto insertable, returns `null`.
 */
const extractFieldAutoInsertValues = (
  unknownField: Field,
  recipient: Pick<Recipient, "email">,
): { fieldId: string; customText: string } | null => {
  const parsedField = ZFieldAndMetaSchema.safeParse(unknownField);

  if (parsedField.error) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `One or more fields have invalid metadata. Error: ${parsedField.error.message}`,
    });
  }

  const field = parsedField.data;
  const fieldId = unknownField.id;

  // Auto insert email fields if the recipient has a valid email.
  if (field.type === FieldType.EMAIL && isRecipientEmailValidForSending(recipient)) {
    return {
      fieldId,
      customText: recipient.email,
    };
  }

  // Auto insert text fields with prefilled values.
  if (field.type === FieldType.TEXT) {
    const { text } = ZTextFieldMeta.parse(field.fieldMeta);

    if (text) {
      return {
        fieldId,
        customText: text,
      };
    }
  }

  // Auto insert number fields with prefilled values.
  if (field.type === FieldType.NUMBER) {
    const { value } = ZNumberFieldMeta.parse(field.fieldMeta);

    if (value) {
      return {
        fieldId,
        customText: value,
      };
    }
  }

  // Auto insert dropdown fields with the default value.
  if (field.type === FieldType.DROPDOWN) {
    const { defaultValue, values = [] } = ZDropdownFieldMeta.parse(field.fieldMeta);

    if (defaultValue && values.some((value) => value.value === defaultValue)) {
      return {
        fieldId,
        customText: defaultValue,
      };
    }
  }

  return null;
};

/**
 * Extracts the auto insertion values for a group of radio or checkbox fields.
 *
 * Pre-checked options are counted across the group. If the group should be auto
 * inserted, every field is returned so the whole group is inserted together,
 * with fields that have no checked options receiving an empty value.
 *
 * Returns an empty list if the group should not be auto inserted.
 */
const extractGroupedOptionFieldAutoInsertValues = (
  items: Array<Field>,
): Array<{ fieldId: string; customText: string }> => {
  const [firstItem] = items;

  if (!firstItem) {
    return [];
  }

  if (firstItem.type === FieldType.RADIO) {
    const itemWithCheckedOption = items.find((item) => {
      const { values = [] } = ZRadioFieldMeta.parse(item.fieldMeta);

      return values.some((value) => value.checked);
    });

    if (!itemWithCheckedOption) {
      return [];
    }

    return items.map((item) => {
      if (item.id !== itemWithCheckedOption.id) {
        return {
          fieldId: item.id,
          customText: "",
        };
      }

      const { values = [] } = ZRadioFieldMeta.parse(item.fieldMeta);

      return {
        fieldId: item.id,
        customText: toRadioCustomText(values.findIndex((value) => value.checked)),
      };
    });
  }

  if (firstItem.type === FieldType.CHECKBOX) {
    const { validationRule, validationLength } = ZCheckboxFieldMeta.parse(firstItem.fieldMeta);

    const validation = checkboxValidationSigns.find((sign) => sign.label === validationRule);

    // Checked before counting the pre-checked options, so an unknown rule is rejected
    // even when nothing is pre-checked.
    if (validationRule && validationLength && !validation) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "Invalid checkbox validation rule",
      });
    }

    const itemCheckedIndices = items.map((item) => {
      const { values = [] } = ZCheckboxFieldMeta.parse(item.fieldMeta);

      return values.flatMap((value, index) => (value.checked ? [index] : []));
    });

    const totalCheckedCount = itemCheckedIndices.reduce(
      (total, indices) => total + indices.length,
      0,
    );

    if (totalCheckedCount === 0) {
      return [];
    }

    if (
      validation &&
      validationLength &&
      !validateCheckboxLength(totalCheckedCount, validation.value, validationLength)
    ) {
      return [];
    }

    return items.map((item, index) => ({
      fieldId: item.id,
      customText:
        itemCheckedIndices[index].length > 0 ? toCheckboxCustomText(itemCheckedIndices[index]) : "",
    }));
  }

  return [];
};
