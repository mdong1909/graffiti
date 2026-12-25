import { db } from "@db/client";
import { envelopes, recipients } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { asc, eq } from "drizzle-orm";

import {
  clickAddSignerButton,
  closeManageSigners,
  getRecipientEmailInputs,
  openDocumentEnvelopeEditor,
  openManageSigners,
  setRecipientEmail,
  setRecipientName,
} from "../fixtures/envelope-editor";
import type { TEnvelopeEditorSurface } from "../fixtures/envelope-editor";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

/**
 * Closing "Manage signers" while an earlier save is still in flight, as on a slow network, must still save
 * what was typed since. `flushAutosave()` once waited for the save in flight and returned without sending
 * the newer one, so the signers came back empty. The test holds the first save open to be in that spot.
 */

const RECIPIENT_SET_MUTATION = "envelope.setRecipients";

// How long to hold the first recipient autosave "in-flight" to emulate prod lag.
const SIMULATED_NETWORK_LAG_MS = 5000;

const FIRST_RECIPIENT = {
  name: "Alice Author",
  email: "alice-autosave-race@example.com",
};

const SECOND_RECIPIENT = {
  name: "Bob Builder",
  email: "bob-autosave-race@example.com",
};

type RecipientSetLagHandle = {
  /** Resolves the instant the first setRecipients request is in-flight on the client. */
  firstRecipientSetInFlight: Promise<void>;
  /** Raw request bodies of every setRecipients call we intercepted. */
  recipientSetRequestBodies: Array<string>;
};

/**
 * Installs a fake "production network lag" on the recipient autosave mutation.
 *
 * Only the FIRST setRecipients request is held open for `lagMs` (this is the save
 * that must still be in-flight when the dialog closes for the race to occur). It
 * resolves `firstRecipientSetInFlight` the instant it is intercepted so the test
 * can keep typing while that save is pending. Subsequent setRecipients requests
 * (e.g. the follow-up save the fixed hook issues) are forwarded immediately so the
 * test does not pay the lag twice.
 */
const installRecipientSetLag = async (
  page: Page,
  lagMs: number,
): Promise<RecipientSetLagHandle> => {
  const { promise: firstRecipientSetInFlight, resolve: markFirstInFlight } =
    Promise.withResolvers<void>();

  const recipientSetRequestBodies: Array<string> = [];

  await page.route("**/fate", async (route) => {
    const request = route.request();

    if (
      request.method() !== "POST" ||
      !(request.postData() ?? "").includes(`"${RECIPIENT_SET_MUTATION}"`)
    ) {
      await route.continue();
      return;
    }

    const callIndex = recipientSetRequestBodies.length + 1;
    recipientSetRequestBodies.push(request.postData() ?? "");

    if (callIndex === 1) {
      // The empty save is now in-flight from the client's perspective.
      markFirstInFlight();

      await new Promise((resolve) => {
        setTimeout(resolve, lagMs);
      });
    }

    await route.continue();
  });

  return { firstRecipientSetInFlight, recipientSetRequestBodies };
};

const assertEnvelopeRecipientsPersisted = async (surface: TEnvelopeEditorSurface) => {
  if (!surface.envelopeId) {
    throw new Error("Expected the document editor surface to have an envelopeId");
  }

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, surface.envelopeId),
      with: {
        recipients: {
          orderBy: asc(recipients.signingOrder),
        },
      },
    }),
    "envelope",
  );

  const persistedEmails = envelope.recipients.map((recipient) => recipient.email).filter(Boolean);

  expect(persistedEmails).toContain(FIRST_RECIPIENT.email);
  expect(persistedEmails).toContain(SECOND_RECIPIENT.email);
};

test.describe("envelope editor recipient autosave race (network lag)", () => {
  test("document editor: typed recipients survive closing the dialog", async ({ page }) => {
    const surface = await openDocumentEnvelopeEditor(page);

    await openManageSigners(surface.root);

    const { firstRecipientSetInFlight, recipientSetRequestBodies } = await installRecipientSetLag(
      page,
      SIMULATED_NETWORK_LAG_MS,
    );

    // 1. Add a second signer row. A blank document already has one empty default
    //    signer, so this schedules an autosave of TWO empty recipients
    //    (name='' / email='') - this is the save that will be in-flight.
    await clickAddSignerButton(surface.root);
    await expect(getRecipientEmailInputs(surface.root)).toHaveCount(2);

    // 2. Wait until that empty autosave is actually in-flight on the client. This
    //    is the precondition the bug needs: a slow save holding the autosave lock.
    await firstRecipientSetInFlight;

    // 3. The author now fills in the recipients they are adding.
    await setRecipientName(surface.root, 0, FIRST_RECIPIENT.name);
    await setRecipientEmail(surface.root, 0, FIRST_RECIPIENT.email);
    await setRecipientName(surface.root, 1, SECOND_RECIPIENT.name);
    await setRecipientEmail(surface.root, 1, SECOND_RECIPIENT.email);

    // 4. Close the dialog before the typed data's debounce fires.
    await closeManageSigners(surface.root);

    // The lagged save must not have been the only one.
    expect(recipientSetRequestBodies.some((body) => body.includes(FIRST_RECIPIENT.email))).toBe(
      true,
    );

    // 5. The fields are for the signer who was typed, not a nameless one.
    await expect(
      surface.root.getByRole("button", { name: `Fields for ${FIRST_RECIPIENT.name}` }),
    ).toBeVisible();

    // 6. And both are saved.
    await assertEnvelopeRecipientsPersisted(surface);
  });
});
