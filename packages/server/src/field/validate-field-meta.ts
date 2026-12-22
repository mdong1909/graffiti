import { validateCheckboxField } from "@graffiti/shared/advanced-fields-validation/validate-checkbox.ts";
import { validateDropdownField } from "@graffiti/shared/advanced-fields-validation/validate-dropdown.ts";
import { validateNumberField } from "@graffiti/shared/advanced-fields-validation/validate-number.ts";
import { validateRadioField } from "@graffiti/shared/advanced-fields-validation/validate-radio.ts";
import { validateTextField } from "@graffiti/shared/advanced-fields-validation/validate-text.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { FieldType } from "@graffiti/shared/records/enums.ts";
import type { TFieldMetaNotOptionalSchema } from "@graffiti/shared/types/field-meta.ts";
import { match } from "ts-pattern";

type ValidateFieldMetaOptions = {
  type: FieldType;
  fieldMeta: TFieldMetaNotOptionalSchema;
  /**
   * Grouped checkbox and radio fields are validated as a whole group via
   * `assertFieldGroupsValid` instead of individually, since validation rules
   * apply to the options across the whole group.
   */
  groupId?: string | null;
  fieldId?: string;
};

/**
 * Validates the field meta for a single field prior to persisting it, so a configuration the
 * signing page would later reject (e.g. a field that is both required and read-only) is never stored.
 *
 * @throws AppError if the field meta is invalid.
 */
export const assertFieldMetaValid = ({
  type,
  fieldMeta,
  groupId,
  fieldId,
}: ValidateFieldMetaOptions): void => {
  if (fieldMeta.type !== type.toLowerCase()) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Field meta type does not match the field type",
    });
  }

  const isGrouped = Boolean(groupId);

  const errors = match(fieldMeta)
    .with({ type: "text" }, (meta) => validateTextField(meta.text || "", meta))
    .with({ type: "number" }, (meta) => validateNumberField(String(meta.value || ""), meta))
    .with({ type: "checkbox" }, (meta) =>
      isGrouped
        ? []
        : validateCheckboxField(meta.values?.map((option) => option.value) ?? [], meta),
    )
    .with({ type: "radio" }, (meta) =>
      isGrouped
        ? []
        : validateRadioField(meta.values?.find((option) => option.checked)?.value, meta),
    )
    .with({ type: "dropdown" }, (meta) => validateDropdownField(undefined, meta))
    .otherwise(() => []);

  if (errors.length > 0) {
    const fieldDescription = fieldId === undefined ? `${type} field` : `${type} field ${fieldId}`;

    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Invalid field meta for ${fieldDescription}: ${errors.join(". ")}`,
      userMessage: errors.join(". "),
    });
  }
};
