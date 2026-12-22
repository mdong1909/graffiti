import { db } from "@db/client";
import { recipients } from "@db/schema/index";
import { seedTestEmail } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { FieldType, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSeedDraftDocument, apiTeamId } from "../../../fixtures/api-seeds";
import { fateSetRecipients } from "../../../fixtures/fate-editor";
import { fateErrorCode } from "../../../fixtures/fate-envelope";
import { expect, test } from "../../../fixtures/test";

test("rejects a recipient listed twice without changing it", async () => {
  const { envelope, api } = await apiSeedDraftDocument({
    recipients: [{ email: seedTestEmail(), name: "Signer" }],
    fieldsPerRecipient: [
      [{ type: FieldType.SIGNATURE, page: 1, positionX: 5, positionY: 5, width: 20, height: 5 }],
    ],
  });

  const [recipient] = envelope.recipients;

  // Each entry is checked against the stored recipient and then written in turn. The first would
  // delete the signature field, which a CC cannot have, and the second would store a signer
  // who then has none.
  const response = await fateSetRecipients(api, {
    teamId: apiTeamId(api),
    envelopeId: envelope.id,
    envelopeType: "DOCUMENT",
    recipients: [
      { id: recipient.id, email: recipient.email, name: recipient.name, role: RecipientRole.CC },
      {
        id: recipient.id,
        email: recipient.email,
        name: recipient.name,
        role: RecipientRole.SIGNER,
      },
    ],
  });

  expect(fateErrorCode(response)).toBe("INVALID_REQUEST");

  const storedRecipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, recipient.id),
      with: {
        fields: true,
      },
    }),
    "recipient",
  );

  expect(storedRecipient.role).toBe(RecipientRole.SIGNER);
  expect(storedRecipient.fields.map((field) => field.type)).toEqual([FieldType.SIGNATURE]);
});
