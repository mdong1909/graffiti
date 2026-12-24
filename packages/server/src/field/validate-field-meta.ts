import { validateCheckboxField } from "@graffiti/shared/advanced-fields-validation/validate-checkbox.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { FieldType } from "@graffiti/shared/records/enums.ts";
import type { TFieldMetaNotOptionalSchema } from "@graffiti/shared/types/field-meta.ts";

type ValidateFieldMetaOptions = {
  type: FieldType;
  fieldMeta: TFieldMetaNotOptionalSchema;
};

/**
 * Validates the field meta for a single field prior to persisting it, so a configuration the
 * signing page would later reject (e.g. a rule for more options than the field has) is never stored.
 *
 * @throws AppError if the field meta is invalid.
 */
export const assertFieldMetaValid = ({ type, fieldMeta }: ValidateFieldMetaOptions): void => {
  if (fieldMeta.type !== type.toLowerCase()) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Field meta type does not match the field type",
    });
  }

  if (fieldMeta.type !== "checkbox") {
    return;
  }

  const errors = validateCheckboxField(
    fieldMeta.values?.map((option) => option.value) ?? [],
    fieldMeta,
  );

  if (errors.length > 0) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Invalid field meta for ${type} field: ${errors.join(". ")}`,
      userMessage: errors.join(". "),
    });
  }
};
