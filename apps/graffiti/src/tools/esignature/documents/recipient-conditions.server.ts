import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import type { SQL } from "drizzle-orm";
import { and, eq, gt, ne, or, sql } from "drizzle-orm";

import { recipients } from "../../../../db/schema/index";

const matchAll = sql`true`;

/**
 * Condition on `recipients` matching recipients in the assistant's envelope
 * positioned strictly after the assistant. Same-step peers are never included.
 */
export const getLaterSigningStepRecipientsCondition = (
  assistant: Pick<Recipient, "id" | "signingOrder" | "envelopeId">,
): SQL => {
  // A NaN or undefined bound would make the comparison match nothing or everything depending on
  // the driver, so fail closed.
  if (!Number.isFinite(assistant.id)) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Assistant id must be a finite number",
    });
  }

  if (typeof assistant.signingOrder !== "number" || !Number.isFinite(assistant.signingOrder)) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Assistant signing order must be a finite number",
    });
  }

  return (
    and(
      eq(recipients.envelopeId, assistant.envelopeId),
      gt(recipients.signingOrder, assistant.signingOrder),
    ) ?? matchAll
  );
};

/**
 * Condition on `recipients` matching every recipient an assistant may act for:
 * themself, plus recipients positioned strictly after them, never their own
 * group peers. Scoped to the assistant's envelope.
 */
const getAssistableRecipientsCondition = (
  assistant: Pick<Recipient, "id" | "signingOrder" | "envelopeId">,
): SQL => {
  return (
    and(
      eq(recipients.envelopeId, assistant.envelopeId),
      or(eq(recipients.id, assistant.id), getLaterSigningStepRecipientsCondition(assistant)),
    ) ?? matchAll
  );
};

/**
 * Condition on `recipients` matching the recipients whose fields the token holder
 * may act on: non-assistants may only act on their own fields, while
 * assistants may also act on fields of unsigned recipients positioned after
 * them.
 *
 * Shared by every field-level endpoint (sign / uninsert) so the
 * RECIPIENT scoping rule cannot drift between them.
 */
export const getRecipientFieldsCondition = ({
  recipient,
  allowAssistantAccessToOtherRecipients,
}: {
  recipient: Pick<Recipient, "id" | "role" | "signingOrder" | "envelopeId">;
  allowAssistantAccessToOtherRecipients: boolean;
}): SQL => {
  if (recipient.role !== RecipientRole.ASSISTANT || !allowAssistantAccessToOtherRecipients) {
    return eq(recipients.id, recipient.id);
  }

  return (
    and(
      ne(recipients.signingStatus, SigningStatus.SIGNED),
      eq(recipients.envelopeId, recipient.envelopeId),
      getAssistableRecipientsCondition(recipient),
    ) ?? matchAll
  );
};
