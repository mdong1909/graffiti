import { db } from "@db/client";
import { envelopes, recipients } from "@db/schema/index";
import { DocumentSigningOrder, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { asc, eq } from "drizzle-orm";

import {
  clickAddMyselfButton,
  clickAddSignerButton,
  closeManageSigners,
  getRecipientEmailInputs,
  getRecipientNameInputs,
  getRecipientRemoveButtons,
  openDocumentEnvelopeEditor,
  openManageSigners,
  setRecipientEmail,
  setRecipientName,
  setRecipientRole,
  turnOnSigningOrder,
} from "../fixtures/envelope-editor";
import { expect, test } from "../fixtures/test";

// The dialog's own behaviour, such as dragging signers into another order, is tested in browser mode.
test("signers, their roles and their order are saved", async ({ page }) => {
  const { root, envelopeId, userEmail, userName } = await openDocumentEnvelopeEditor(page);

  await openManageSigners(root);
  await clickAddMyselfButton(root);
  await expect(getRecipientEmailInputs(root).nth(0)).toHaveValue(userEmail);

  await clickAddSignerButton(root);
  await clickAddSignerButton(root);
  await clickAddSignerButton(root);
  await setRecipientEmail(root, 1, "second@example.com");
  await setRecipientName(root, 1, "Second Signer");
  await setRecipientEmail(root, 2, "removed@example.com");
  await setRecipientEmail(root, 3, "copy@example.com");
  await setRecipientName(root, 3, "Copy Reader");
  await setRecipientRole(root, 3, "Receives copy");
  await getRecipientRemoveButtons(root).nth(2).click();
  await expect(getRecipientEmailInputs(root)).toHaveCount(3);
  await turnOnSigningOrder(root);
  await closeManageSigners(root);

  await root.reload();
  await openManageSigners(root);
  await expect(getRecipientEmailInputs(root)).toHaveCount(3);
  await expect(getRecipientEmailInputs(root).nth(1)).toHaveValue("second@example.com");
  await expect(getRecipientNameInputs(root).nth(1)).toHaveValue("Second Signer");
  await expect(root.locator("#signingOrder")).toBeChecked();

  const saved = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    with: {
      documentMeta: true,
      recipients: {
        columns: {
          email: true,
          name: true,
          role: true,
        },
        orderBy: asc(recipients.signingOrder),
      },
    },
  });

  expect(saved?.documentMeta.signingOrder).toBe(DocumentSigningOrder.SEQUENTIAL);
  expect(saved?.recipients).toEqual([
    { email: userEmail, name: userName, role: RecipientRole.SIGNER },
    { email: "second@example.com", name: "Second Signer", role: RecipientRole.SIGNER },
    { email: "copy@example.com", name: "Copy Reader", role: RecipientRole.CC },
  ]);
});
