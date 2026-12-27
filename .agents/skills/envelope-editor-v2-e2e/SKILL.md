---
name: envelope-editor-v2-e2e
description: Writing and maintaining Playwright E2E tests for the Envelope Editor V2. Use when the user needs to create, modify, debug, or extend E2E tests in packages/testing/e2e/envelope-editor-v2/. Triggers include requests to "write an e2e test", "add a test for the envelope editor", "test envelope settings/recipients/fields/items", "fix a failing envelope test", or any task involving Playwright tests for the envelope editor feature.
---

# Envelope Editor V2 E2E Tests

The tests live in `packages/testing/e2e/envelope-editor-v2/`, one file per part of the editor. There is one editor: a draft document with one PDF, at `/esignature/<id>/edit`.

## Opening the editor

`openDocumentEnvelopeEditor(page)` from `fixtures/envelope-editor.ts` seeds a user, an estate and a draft, signs in and opens the draft. It returns the surface the tests pass around:

```typescript
type TEnvelopeEditorSurface = {
  root: Page;
  envelopeId: string;
  userId: number;
  userEmail: string;
  userName: string;
  estateId: number;
};
```

## A test

Do something in the editor, move to another step and back to check the screen kept it, then check the database.

```typescript
import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { eq } from "drizzle-orm";

import {
  clickAddMyselfButton,
  clickEnvelopeEditorStep,
  getRecipientEmailInputs,
  openDocumentEnvelopeEditor,
} from "../fixtures/envelope-editor";
import { expect, test } from "../fixtures/test";

test("a sender adds themselves as a signer", async ({ page }) => {
  const { root, envelopeId, userEmail } = await openDocumentEnvelopeEditor(page);

  await clickAddMyselfButton(root);

  await clickEnvelopeEditorStep(root, "addFields");
  await clickEnvelopeEditorStep(root, "upload");
  await expect(getRecipientEmailInputs(root).first()).toHaveValue(userEmail);

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      with: {
        recipients: true,
      },
    }),
    "envelope",
  );

  expect(envelope.recipients.map(({ email }) => email)).toEqual([userEmail]);
});
```

`fixtures/envelope-editor.ts` has the locators and actions for the PDF, recipients, signing order and fields. `fixtures/generic.ts` has the ones for text and menus. Read them before writing a new one.

## Running tests

From the repository root, with `CI=true` so no browser window opens:

```bash
CI=true pnpm --filter @graffiti/testing run test:dev e2e/envelope-editor-v2/envelope-recipients.spec.ts
```

Run `pnpm run db:seed` first when the schema or the seeds changed. Every run in a checkout shares one dev server and database, so do one run at a time.

## Pitfalls

- Look an envelope up by `surface.envelopeId`. Tests run in parallel, so never take the newest one.
- The editor saves by itself, after a short wait. Poll the database with `expect(...).toPass()` when nothing on screen says the save is done.
- A document that was sent can't be edited. Test that in a document seeded as sent.
