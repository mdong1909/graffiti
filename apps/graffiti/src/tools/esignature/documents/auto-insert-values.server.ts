import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { Field, Recipient } from "@graffiti/shared/records/rows.ts";
import { ZFieldAndMetaSchema } from "@graffiti/shared/types/field-meta.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";

/**
 * The values to insert into a recipient's fields when the fields are first shown to them:
 * their email, which is known in advance. Also checks the settings of every field.
 */
export const extractRecipientAutoInsertValues = (
  fields: Array<Field>,
  recipient: Pick<Recipient, "id" | "email">,
): Array<{ fieldId: string; customText: string }> =>
  fields.flatMap((field) => {
    // Backup check.
    if (field.recipientId !== recipient.id) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `Mismatch between field recipient ID and passed in recipient ID`,
      });
    }

    const parsedField = ZFieldAndMetaSchema.safeParse(field);

    if (parsedField.error) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `One or more fields have invalid metadata. Error: ${parsedField.error.message}`,
      });
    }

    if (field.type !== FieldType.EMAIL || !isRecipientEmailValidForSending(recipient)) {
      return [];
    }

    return [{ fieldId: field.id, customText: recipient.email }];
  });
