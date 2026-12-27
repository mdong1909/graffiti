import { db } from "@db/client";
import { documentAuditLogs, identityConfirmations, recipients } from "@db/schema/index";
import { seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedTeamMember } from "@db/seed/teams";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import { FieldType, SigningStatus, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuthOptions } from "@graffiti/shared/utils/document-auth.ts";
import type { APIRequestContext } from "@playwright/test";
import { and, asc, eq } from "drizzle-orm";

import { newAdminApi, newAnonymousApi } from "../fixtures/api-contexts";
import { apiSignInAs } from "../fixtures/api-seeds";
import { apiSignin, apiSignout, authHeaders, removeUserPassword } from "../fixtures/authentication";
import { getDevInboxCode } from "../fixtures/dev-inbox";
import {
  getCompleteButton,
  insertSigningFields,
  waitForSigningCanvas,
} from "../fixtures/envelope-signing";
import { callFate } from "../fixtures/fate";
import { readJson } from "../fixtures/json";
import {
  completeDocumentWithTokenViaApi,
  confirmSigningViaApi,
  postSignRoute,
  readSignRouteError,
} from "../fixtures/signing";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";
import { generateEmailTwoFactorCode } from "../fixtures/two-factor";

test.describe.configure({ mode: "parallel", timeout: 60_000 });

const PASSWORD = "password";

test.describe("signing on screen", () => {
  test("a signed-in member with an older session signs without extra proof", async ({ page }) => {
    const { council, signers } = await seedContract();
    const [recipient] = signers;

    await apiSignin({ page, email: council.email, redirectPath: null });
    await expireSignIn(council.id);
    await page.goto(`/sign/${recipient.token}`);
    await waitForSigningCanvas(page);
    await getCompleteButton(page).click();

    const dialog = page.getByRole("dialog");

    await expect(dialog.getByRole("button", { name: "Sign document", exact: true })).toBeVisible();
    await expect(dialog.getByLabel("Password", { exact: true })).toBeHidden();
    await dialog.getByRole("button", { name: "Sign document", exact: true }).click();
    await page.waitForURL(`/sign/${recipient.token}/complete`);

    expect(await findConfirmations(recipient.envelopeId)).toEqual([null]);
  });

  test("a council member confirms with their password, and a wrong one signs nothing", async ({
    page,
  }) => {
    const { council, signers } = await seedContract({
      fields: [FieldType.INITIALS],
      requireCode: true,
    });
    const [recipient] = signers;

    await apiSignin({ page, email: council.email, redirectPath: `/sign/${recipient.token}` });
    await insertSigningFields(page, await waitForSigningCanvas(page), recipient.fields);
    await getCompleteButton(page).click();

    const dialog = page.getByRole("dialog");

    // The page still counts on the sign-in, and the server no longer does.
    await expireSignIn(council.id);
    await dialog.getByRole("button", { name: "Sign document", exact: true }).click();
    await enterSigningCode(page, recipient);
    await expect(dialog.getByText("Please confirm it’s you")).toBeVisible();

    await dialog.getByLabel("Password", { exact: true }).fill("wrong-password");
    await dialog.getByRole("button", { name: "Sign document", exact: true }).click();
    await expect(dialog.getByText("That password isn't right")).toBeVisible();
    expect(await getSigningStatus(recipient.id)).toBe(SigningStatus.NOT_SIGNED);

    await dialog.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await dialog.getByRole("button", { name: "Sign document", exact: true }).click();
    await page.waitForURL(`/sign/${recipient.token}/complete`);

    expect(await findConfirmations(recipient.envelopeId)).toEqual(["PASSWORD"]);
  });

  test("a forwarded council link opens nothing, signed out or as another member", async ({
    page,
  }) => {
    const { council, other, signers } = await seedContract();
    const link = `/sign/${signers[0].token}`;

    await page.goto(link);
    await expect(
      page.getByRole("heading", { name: "Sign in to open this document" }),
    ).toBeVisible();
    await expect(page.locator("body")).not.toContainText(council.email);

    await apiSignin({ page, email: other.email, redirectPath: link });
    await expect(
      page.getByRole("heading", { name: "This document is for someone else" }),
    ).toBeVisible();
    await expect(page.locator("body")).not.toContainText(council.email);
  });

  test("someone without a password sets up a passkey before the contract and signs with it", async ({
    page,
  }) => {
    const { council, signers } = await seedContract({ requireCode: true });
    const [recipient] = signers;

    await addVirtualAuthenticator(page);
    await apiSignin({ page, email: council.email, redirectPath: null });
    await removeUserPassword(council.id);
    await expireSignIn(council.id);

    await page.goto(`/sign/${recipient.token}`);
    await expect(page.getByRole("heading", { name: "Set up a passkey to sign" })).toBeVisible();

    const dialog = page.getByRole("dialog");

    // A click before hydration does nothing.
    await expect(async () => {
      await page.getByRole("button", { name: "Set up a passkey" }).click();
      await expect(dialog).toBeVisible({ timeout: 2000 });
    }).toPass();

    await dialog.getByRole("button", { name: "Send code" }).click();
    await dialog
      .getByLabel("Code from your email")
      .fill(await getDevInboxCode({ to: council.email, subject: "Your code to add a passkey" }));
    await dialog.getByRole("button", { name: "Continue" }).click();

    await expect(dialog.getByLabel("Passkey name")).toBeVisible();
    await dialog.getByRole("button", { name: "Continue" }).click();

    await waitForSigningCanvas(page);
    await getCompleteButton(page).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Sign document", exact: true })
      .click();
    await enterSigningCode(page, recipient);
    await page.waitForURL(`/sign/${recipient.token}/complete`);

    expect(await findConfirmations(recipient.envelopeId)).toEqual(["PASSKEY"]);
  });
});

test.describe("signing through the API", () => {
  test("two tabs completing at once sign one time", async () => {
    const { council, signers } = await seedContract();
    const [recipient] = signers;
    const api = await apiSignInAs(council);

    const confirmationIds = [
      await confirmSigningViaApi(api, recipient.token),
      await confirmSigningViaApi(api, recipient.token),
    ];

    const answers = await Promise.all(
      confirmationIds.map(async (confirmationId) => await complete(api, recipient, confirmationId)),
    );

    expect(new Set(answers)).toEqual(new Set(["ALREADY_SIGNED", "SIGNED"]));
    expect(await findConfirmations(recipient.envelopeId)).toEqual(["PASSWORD"]);
  });

  test("one confirmation sent twice at once signs one time", async () => {
    const { council, signers } = await seedContract();
    const [recipient] = signers;
    const api = await apiSignInAs(council);
    const confirmationId = await confirmSigningViaApi(api, recipient.token);

    const answers = await Promise.all([
      complete(api, recipient, confirmationId),
      complete(api, recipient, confirmationId),
    ]);

    expect(new Set(answers)).toEqual(new Set(["ALREADY_SIGNED", "SIGNED"]));
    expect(await findConfirmations(recipient.envelopeId)).toEqual(["PASSWORD"]);
  });

  test("members signing at the same time each sign with their own confirmation", async () => {
    const { council, other, signers } = await seedContract({ withOther: true });

    await Promise.all(
      [council, other].map(async (member, index) => {
        const api = await apiSignInAs(member);
        const { token, envelopeId } = signers[index];

        await completeDocumentWithTokenViaApi(api, {
          token,
          envelopeId,
          confirmationId: await confirmSigningViaApi(api, token),
        });
      }),
    );

    expect(await findConfirmations(signers[0].envelopeId)).toEqual(["PASSWORD", "PASSWORD"]);
  });

  test("a member whose account is switched off can neither sign nor fall back to the link", async () => {
    const { council, signers } = await seedContract();
    const [recipient] = signers;
    const api = await apiSignInAs(council);
    const confirmationId = await confirmSigningViaApi(api, recipient.token);

    const disabled = await callFate(await newAdminApi(), {
      kind: "mutation",
      name: "adminUser.disable",
      input: {
        id: council.id,
      },
      select: ["id"],
    });

    expect(disabled.ok).toBe(true);
    expect(await complete(api, recipient, confirmationId)).toBe("SIGNER_SIGN_IN_REQUIRED");
    expect(await complete(await newAnonymousApi(), recipient)).toBe("SIGNER_SIGN_IN_REQUIRED");
    expect(await getSigningStatus(recipient.id)).toBe(SigningStatus.NOT_SIGNED);
  });
});

test.describe("adding a passkey", () => {
  test("an open session alone cannot add one", async () => {
    const { council } = await seedContract();
    const api = await apiSignInAs(council);

    const options = await api.get("/api/auth/passkey/generate-register-options");

    expect(options.status()).toBe(403);
    expect(await readJson(options)).toMatchObject({ code: "CONFIRMATION_REQUIRED" });

    const registration = await api.post("/api/auth/passkey/verify-registration", {
      headers: authHeaders(),
      data: { response: {} },
    });

    expect(registration.ok()).toBe(false);

    // Someone with a password has to know it: the mailbox may be open in the same browser.
    const emailCode = await callFate(api, {
      kind: "mutation",
      name: "passkeyProof.sendCode",
      input: {},
      select: ["id"],
    });

    expect(emailCode).toMatchObject({
      ok: false,
      error: { issues: { appError: { code: "EMAIL_CODE_NOT_ALLOWED" } } },
    });
  });

  test("a proof adds one passkey, which then signs in and signs a contract", async ({ page }) => {
    const { council, signers } = await seedContract();
    const [recipient] = signers;

    await addVirtualAuthenticator(page);
    await apiSignin({
      page,
      email: council.email,
      redirectPath: "/settings/security/passkeys",
    });

    const dialog = page.getByRole("dialog");

    await expect(async () => {
      await page.getByRole("button", { name: "Add passkey" }).click();
      await expect(dialog).toBeVisible({ timeout: 2000 });
    }).toPass();

    await dialog.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await dialog.getByRole("button", { name: "Continue" }).click();
    await expect(dialog.getByLabel("Passkey name")).toBeVisible();
    await dialog.getByLabel("Passkey name").fill("Test key");
    await dialog.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Test key" })).toBeVisible();

    const second = await page.context().request.get("/api/auth/passkey/generate-register-options");

    expect(second.status()).toBe(403);

    // The passkey they have now proves who they are as well as the password does.
    await page.getByRole("button", { name: "Add passkey" }).click();
    await dialog.getByRole("button", { name: "Use a passkey" }).click();
    await expect(dialog.getByLabel("Passkey name")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await apiSignout({ page });
    await page.goto(`/signin?returnTo=${encodeURIComponent(`/sign/${recipient.token}`)}`);
    await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
    await page.getByRole("button", { name: "Passkey" }).click();

    await page.waitForURL(`/sign/${recipient.token}`);
    await waitForSigningCanvas(page);
    await getCompleteButton(page).click();
    await dialog.getByRole("button", { name: "Sign document", exact: true }).click();
    await page.waitForURL(`/sign/${recipient.token}/complete`);

    expect(await findConfirmations(recipient.envelopeId)).toEqual([null]);
  });
});

const enterSigningCode = async (page: Page, recipient: { envelopeId: string; email: string }) => {
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/Expires in/)).toBeVisible();
  await dialog.getByLabel("2FA code").fill(generateEmailTwoFactorCode(recipient));
  await dialog.getByRole("button", { name: "Verify & Complete" }).click();
};

type SeedContractOptions = {
  requireCode?: boolean;
  fields?: Array<FieldType>;
  /** Sends another contract to the same people. */
  estate?: Awaited<ReturnType<typeof seedEstate>>;
  /** Sends it to a second member in place of the vendor. */
  withOther?: boolean;
};

const seedEstate = async () => {
  const { user: owner, team } = await seedUser();
  const council = await seedTeamMember({
    estateId: team.id,
    role: EstateMemberRole.COUNCIL,
    name: "Sam Council",
  });
  const other = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

  return { owner, team, council, other };
};

/** A contract waiting for a council member and a vendor (or a second member). */
const seedContract = async ({
  fields = [],
  estate,
  requireCode = false,
  withOther = false,
}: SeedContractOptions = {}) => {
  const { owner, team, council, other } = estate ?? (await seedEstate());

  const { document, recipients: seeded } = await seedPendingDocumentWithFullFields({
    owner,
    estateId: team.id,
    recipients: [council, withOther ? other : seedTestEmail()],
    fields,
    updateDocumentOptions: {
      authOptions: createDocumentAuthOptions({
        globalAccessAuth: requireCode ? ["TWO_FACTOR_AUTH"] : [],
      }),
    },
  });

  return {
    council,
    other,
    signers: seeded.map((recipient) => ({
      ...recipient,
      documentMetaId: document.documentMetaId,
    })),
  };
};

/** Completes the contract and answers its status, or the code it was refused with. */
const complete = async (
  api: APIRequestContext,
  { token, envelopeId }: { token: string; envelopeId: string },
  confirmationId?: string,
) => {
  const response = await postSignRoute(api, token, "complete", {
    envelopeId,
    confirmationId,
    agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
  });

  if (!response.ok()) {
    return (await readSignRouteError(response))?.code;
  }

  return (await readJson<{ status: string }>(response)).status;
};

/** As if they had signed in longer ago than counts as confirming. */
const expireSignIn = async (userId: number) => {
  await db
    .update(identityConfirmations)
    .set({
      expiresAt: new Date(Date.now() - 1000),
    })
    .where(eq(identityConfirmations.userId, userId));
};

const getSigningStatus = async (recipientId: number) => {
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.id, recipientId),
  });

  return recipient?.signingStatus;
};

/** How each completion in the document's history was confirmed: null for a vendor's. */
const findConfirmations = async (envelopeId: string) => {
  const logs = await db.query.documentAuditLogs.findMany({
    where: and(
      eq(documentAuditLogs.envelopeId, envelopeId),
      eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED),
    ),
    orderBy: asc(documentAuditLogs.createdAt),
  });

  return logs.map(({ data }) =>
    typeof data === "object" && data !== null && "confirmedWith" in data
      ? data.confirmedWith
      : null,
  );
};

/** A device with a fingerprint reader that always recognises its owner. */
const addVirtualAuthenticator = async (page: Page) => {
  const client = await page.context().newCDPSession(page);

  await client.send("WebAuthn.enable");
  await client.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
};
