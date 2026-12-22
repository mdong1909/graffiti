import { FieldType } from "@graffiti/db/enums";
import {
  seedPendingDocumentNoFields,
  seedPendingDocumentWithFullFields,
} from "@graffiti/db/seed/documents";
import { seedTestEmail, seedUser } from "@graffiti/db/seed/users";
import { ZRecipientAuthOptionsSchema } from "@graffiti/lib/types/document-auth";
import {
  createDocumentAuthOptions,
  createRecipientAuthOptions,
} from "@graffiti/lib/utils/document-auth";

import { apiSignin, apiSignout } from "../fixtures/authentication";
import {
  clickSigningField,
  getCompleteButton,
  insertSigningFields,
  waitForSigningCanvas,
} from "../fixtures/envelope-signing";
import { signSignaturePad } from "../fixtures/signature";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel", timeout: 60_000 });

test("[DOCUMENT_AUTH]: should allow signing when no auth setup", async ({ page }) => {
  const { user, team } = await seedUser();

  const { user: recipientWithAccount } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [recipientWithAccount, seedTestEmail()],
  });

  // Check that both are granted access.
  for (const recipient of recipients) {
    const { token, fields } = recipient;

    const signUrl = `/sign/${token}`;

    await page.goto(signUrl);
    await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

    await signSignaturePad(page);

    await insertSigningFields(page, await waitForSigningCanvas(page), fields);

    await getCompleteButton(page).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sign", exact: true }).click();
    await page.waitForURL(`${signUrl}/complete`);
  }
});

test("[DOCUMENT_AUTH]: should allow signing with valid global auth", async ({ page }) => {
  const { user, team } = await seedUser();

  const { user: recipientWithAccount } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [recipientWithAccount],
    updateDocumentOptions: {
      authOptions: createDocumentAuthOptions({
        globalAccessAuth: [],
        globalActionAuth: ["ACCOUNT"],
      }),
    },
  });

  const recipient = recipients[0];

  const { token, fields } = recipient;

  const signUrl = `/sign/${token}`;

  await apiSignin({
    page,
    email: recipientWithAccount.email,
    redirectPath: signUrl,
  });

  await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

  await signSignaturePad(page);

  await insertSigningFields(page, await waitForSigningCanvas(page), fields);

  await getCompleteButton(page).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign", exact: true }).click();
  await page.waitForURL(`${signUrl}/complete`);
});

// Currently document auth for signing/approving/viewing is not required.
test.skip("[DOCUMENT_AUTH]: should deny signing document when required for global auth", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const { user: recipientWithAccount } = await seedUser();

  const { recipients } = await seedPendingDocumentNoFields({
    owner: user,
    teamId: team.id,
    recipients: [recipientWithAccount],
    updateDocumentOptions: {
      authOptions: createDocumentAuthOptions({
        globalAccessAuth: [],
        globalActionAuth: ["ACCOUNT"],
      }),
    },
  });

  const recipient = recipients[0];

  const { token } = recipient;

  await page.goto(`/sign/${token}`);
  await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

  await getCompleteButton(page).click();
  await expect(page.getByRole("paragraph")).toContainText(
    "Reauthentication is required to sign the document",
  );
});

test("[DOCUMENT_AUTH]: should deny signing fields when required for global auth", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const { user: recipientWithAccount } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [recipientWithAccount, seedTestEmail()],
    updateDocumentOptions: {
      authOptions: createDocumentAuthOptions({
        globalAccessAuth: [],
        globalActionAuth: ["ACCOUNT"],
      }),
    },
  });

  // Check that both are denied access.
  for (const recipient of recipients) {
    const { token, fields } = recipient;

    await page.goto(`/sign/${token}`);
    await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

    await signSignaturePad(page);

    for (const field of fields) {
      if (field.type !== FieldType.SIGNATURE) {
        continue;
      }

      await clickSigningField(await waitForSigningCanvas(page), field);
      await expect(page.getByRole("dialog")).toContainText(
        "Reauthentication is required to sign this field",
      );
      await page.getByRole("button", { name: "Cancel" }).click();
    }
  }
});

test("[DOCUMENT_AUTH]: should allow field signing when required for recipient auth", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const { user: recipientWithInheritAuth } = await seedUser();
  const { user: recipientWithExplicitNoneAuth } = await seedUser();
  const { user: recipientWithExplicitAccountAuth } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [
      recipientWithInheritAuth,
      recipientWithExplicitNoneAuth,
      recipientWithExplicitAccountAuth,
    ],
    recipientsCreateOptions: [
      {
        authOptions: createRecipientAuthOptions({
          accessAuth: [],
          actionAuth: [],
        }),
      },
      {
        authOptions: createRecipientAuthOptions({
          accessAuth: [],
          actionAuth: ["EXPLICIT_NONE"],
        }),
      },
      {
        authOptions: createRecipientAuthOptions({
          accessAuth: [],
          actionAuth: ["ACCOUNT"],
        }),
      },
    ],
    fields: [FieldType.DATE, FieldType.SIGNATURE],
  });

  for (const recipient of recipients) {
    const { token, fields } = recipient;
    const { actionAuth } = ZRecipientAuthOptionsSchema.parse(recipient.authOptions);

    // This document has no global action auth, so only account should require auth.
    const isAuthRequired = actionAuth.includes("ACCOUNT");

    const signUrl = `/sign/${token}`;

    await page.goto(signUrl);
    await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

    if (isAuthRequired) {
      // The signature is checked for reauthentication once it has been drawn.
      await signSignaturePad(page);

      for (const field of fields) {
        if (field.type !== FieldType.SIGNATURE) {
          continue;
        }

        await clickSigningField(await waitForSigningCanvas(page), field);
        await expect(page.getByRole("dialog")).toContainText(
          "Reauthentication is required to sign this field",
        );
        await page.getByRole("button", { name: "Cancel" }).click();
      }

      // Sign in and it should work.
      await apiSignin({
        page,
        email: recipient.email,
        redirectPath: signUrl,
      });
    }

    if (fields.some((field) => field.type === FieldType.SIGNATURE)) {
      await signSignaturePad(page);
    }

    await insertSigningFields(page, await waitForSigningCanvas(page), fields);

    await getCompleteButton(page).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sign", exact: true }).click();
    await page.waitForURL(`${signUrl}/complete`);

    if (isAuthRequired) {
      await apiSignout({ page });
    }
  }
});

test("[DOCUMENT_AUTH]: should allow field signing when required for recipient and global auth", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const { user: recipientWithInheritAuth } = await seedUser();
  const { user: recipientWithExplicitNoneAuth } = await seedUser();
  const { user: recipientWithExplicitAccountAuth } = await seedUser();

  const { recipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [
      recipientWithInheritAuth,
      recipientWithExplicitNoneAuth,
      recipientWithExplicitAccountAuth,
    ],
    recipientsCreateOptions: [
      {
        authOptions: createRecipientAuthOptions({
          accessAuth: [],
          actionAuth: [],
        }),
      },
      {
        authOptions: createRecipientAuthOptions({
          accessAuth: [],
          actionAuth: ["EXPLICIT_NONE"],
        }),
      },
      {
        authOptions: createRecipientAuthOptions({
          accessAuth: [],
          actionAuth: ["ACCOUNT"],
        }),
      },
    ],
    fields: [FieldType.DATE, FieldType.SIGNATURE],
    updateDocumentOptions: {
      authOptions: createDocumentAuthOptions({
        globalAccessAuth: [],
        globalActionAuth: ["ACCOUNT"],
      }),
    },
  });

  for (const recipient of recipients) {
    const { token, fields } = recipient;
    const { actionAuth } = ZRecipientAuthOptionsSchema.parse(recipient.authOptions);

    // This document HAS global action auth, so account and inherit should require auth.
    const isAuthRequired = actionAuth.includes("ACCOUNT") || actionAuth.length === 0;

    const signUrl = `/sign/${token}`;

    await page.goto(signUrl);
    await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

    if (isAuthRequired) {
      // The signature is checked for reauthentication once it has been drawn.
      await signSignaturePad(page);

      for (const field of fields) {
        if (field.type !== FieldType.SIGNATURE) {
          continue;
        }

        await clickSigningField(await waitForSigningCanvas(page), field);
        await expect(page.getByRole("dialog")).toContainText(
          "Reauthentication is required to sign this field",
        );
        await page.getByRole("button", { name: "Cancel" }).click();
      }

      // Sign in and it should work.
      await apiSignin({
        page,
        email: recipient.email,
        redirectPath: signUrl,
      });
    }

    if (fields.some((field) => field.type === FieldType.SIGNATURE)) {
      await signSignaturePad(page);
    }

    await insertSigningFields(page, await waitForSigningCanvas(page), fields);

    await getCompleteButton(page).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sign", exact: true }).click();
    await page.waitForURL(`${signUrl}/complete`);

    if (isAuthRequired) {
      await apiSignout({ page });
    }
  }
});
