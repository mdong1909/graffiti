import { DateTime } from "luxon";
import { match, P } from "ts-pattern";
import { z } from "zod";

import { DEFAULT_DOCUMENT_DATE_FORMAT } from "../constants/date-formats.ts";
import { DEFAULT_DOCUMENT_TIME_ZONE } from "../constants/time-zones.ts";
import { AppError, AppErrorCode } from "../errors/app-error.ts";
import { FieldType } from "../records/enums.ts";
import type { Field } from "../records/rows.ts";
import type { TDocumentMeta } from "../types/document-meta.ts";
import { ZCheckboxFieldMeta, ZTextFieldMeta } from "../types/field-meta.ts";
import type { TSignEnvelopeFieldValue } from "../types/signing/sign-envelope-field.ts";
import { toCheckboxCustomText } from "./fields.ts";
import { zEmail } from "./zod.ts";

export type ExtractFieldInsertionValuesOptions = {
  fieldValue: TSignEnvelopeFieldValue;
  field: Field;
  documentMeta: Pick<TDocumentMeta, "timezone" | "dateFormat">;
};

export const extractFieldInsertionValues = ({
  fieldValue,
  field,
  documentMeta,
}: ExtractFieldInsertionValuesOptions): { customText: string; inserted: boolean } => {
  return match(fieldValue)
    .with({ type: FieldType.EMAIL }, (fieldValue) => {
      const parsedEmailValue = zEmail().nullable().safeParse(fieldValue.value);

      if (!parsedEmailValue.success) {
        throw new AppError(AppErrorCode.INVALID_BODY, {
          message: "Invalid email",
        });
      }

      if (parsedEmailValue.data === null) {
        return {
          customText: "",
          inserted: false,
        };
      }

      return {
        customText: parsedEmailValue.data,
        inserted: true,
      };
    })
    .with({ type: P.union(FieldType.NAME, FieldType.INITIALS) }, (fieldValue) => {
      const parsedGenericStringValue = z.string().min(1).nullable().safeParse(fieldValue.value);

      if (!parsedGenericStringValue.success) {
        throw new AppError(AppErrorCode.INVALID_BODY, {
          message: "Value is required",
        });
      }

      if (parsedGenericStringValue.data === null) {
        return {
          customText: "",
          inserted: false,
        };
      }

      return {
        customText: parsedGenericStringValue.data,
        inserted: true,
      };
    })
    .with({ type: FieldType.DATE }, (fieldValue) => {
      if (!fieldValue.value) {
        return {
          customText: "",
          inserted: false,
        };
      }

      return {
        customText: DateTime.now()
          .setZone(documentMeta.timezone ?? DEFAULT_DOCUMENT_TIME_ZONE)
          .toFormat(documentMeta.dateFormat ?? DEFAULT_DOCUMENT_DATE_FORMAT),
        inserted: true,
      };
    })
    .with({ type: FieldType.TEXT }, (fieldValue) => {
      if (fieldValue.value === null) {
        return {
          customText: "",
          inserted: false,
        };
      }

      const { required } = ZTextFieldMeta.parse(field.fieldMeta);

      if (required && !fieldValue.value) {
        throw new AppError(AppErrorCode.INVALID_BODY, {
          message: "Value is required",
        });
      }

      return {
        customText: fieldValue.value,
        inserted: true,
      };
    })
    .with({ type: FieldType.CHECKBOX }, (fieldValue) => {
      if (fieldValue.value === null || fieldValue.value.length === 0) {
        return {
          customText: "",
          inserted: false,
        };
      }

      const parsedCheckboxFieldParsedMeta = ZCheckboxFieldMeta.parse(field.fieldMeta);
      const checkboxFieldValues = parsedCheckboxFieldParsedMeta.values || [];

      const { value } = fieldValue;

      const selectedValues = value.map((valueIndex) => checkboxFieldValues[valueIndex]);

      if (selectedValues.some((value) => !value)) {
        throw new AppError(AppErrorCode.INVALID_BODY, {
          message: "Invalid checkbox values",
        });
      }

      // The validation rule is deliberately not enforced here. Recipients may select
      // any options while signing, and the rule is enforced when they complete the document.
      return {
        customText: toCheckboxCustomText(fieldValue.value),
        inserted: true,
      };
    })
    .with({ type: FieldType.SIGNATURE }, (fieldValue) => {
      const { value } = fieldValue;

      if (!value) {
        return {
          customText: "",
          inserted: false,
        };
      }

      return {
        customText: "",
        inserted: true,
      };
    })
    .exhaustive();
};
