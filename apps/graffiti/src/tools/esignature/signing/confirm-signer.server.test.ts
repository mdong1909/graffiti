import { generateTwoFactorTokenFromEmail } from "@graffiti/server/2fa/email/generate-2fa-token-from-email.ts";
import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import {
  DocumentSigningOrder,
  FieldType,
  IdentityConfirmationMethod,
  IdentityConfirmationPurpose,
  RecipientRole,
  SigningStatus,
  EstateMemberInviteStatus,
  EstateMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { setConfigSource, getConfig } from "@graffiti/shared/utils/config.ts";
import { createDocumentAuthOptions } from "@graffiti/shared/utils/document-auth.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import {
  documentAuditLogs,
  documentMetas,
  envelopes,
  fields,
  identityConfirmations,
  recipients,
  sessions,
  estateMembers,
  users,
} from "../../../../db/schema/index";
import { seedPendingDocumentWithFullFields } from "../../../../db/seed/documents";
import { seedInvite, seedTeamMember } from "../../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { confirmWithPassword, recordSignIn } from "../../../server/auth/identity-confirmation";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { completeDocumentWithToken } from "./complete-document-with-token.server";
import { findRecipientAccess } from "./recipient-access.server";
import { rejectDocumentWithToken } from "./reject-document-with-token.server";
import type { SigningViewer } from "./signer-account.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const originalConfig = getConfig();

beforeAll(async () => {
  setConfigSource(() => ({ ...originalConfig, ENCRYPTION_KEY: "test-signing" }));
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  setConfigSource(() => originalConfig);
  await testDb.dispose();
});

const seedEstate = async () => {
  const { user: owner, team } = await seedUser();
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

  return { owner, team, council };
};

type Estate = Awaited<ReturnType<typeof seedEstate>>;

/** A contract out for signing by one person, with no signature field. */
const sendContract = async (
  { owner, team }: Estate,
  email: string,
  options: { requireCode?: boolean; fields?: Array<FieldType>; role?: RecipientRole } = {},
) => {
  const { document, recipients: seeded } = await seedPendingDocumentWithFullFields({
    owner,
    estateId: team.id,
    recipients: [email],
    updateDocumentOptions: {
      authOptions: createDocumentAuthOptions({
        globalAccessAuth: options.requireCode ? ["TWO_FACTOR_AUTH"] : [],
      }),
    },
    recipientsCreateOptions: [{ role: options.role ?? RecipientRole.SIGNER }],
    fields: options.fields ?? [],
  });
  const [recipient] = seeded;

  const id = { type: "envelopeId", id: document.id } as const;

  return {
    envelopeId: document.id,
    recipient,
    complete: async (viewer?: SigningViewer, confirmationId?: string) =>
      await completeDocumentWithToken({
        token: recipient.token,
        id,
        viewer,
        accessAuthOptions: options.requireCode
          ? {
              type: "TWO_FACTOR_AUTH",
              method: "email",
              token: await generateTwoFactorTokenFromEmail({
                envelopeId: document.id,
                email: recipient.email,
              }),
            }
          : undefined,
        confirmationId,
        agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
      }),
    reject: async (viewerId?: number) =>
      await rejectDocumentWithToken({
        token: recipient.token,
        id,
        reason: "Wrong price",
        viewerId,
      }),
    accessFor: async (viewerId?: number) =>
      (await findRecipientAccess({ token: recipient.token, viewerId }))?.access,
    findCompletedLog: async () =>
      await db.query.documentAuditLogs.findFirst({
        where: and(
          eq(documentAuditLogs.envelopeId, document.id),
          eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED),
        ),
      }),
    findRecipient: async () =>
      await db.query.recipients.findFirst({
        where: eq(recipients.id, recipient.id),
      }),
  };
};

const signIn = async (userId: number): Promise<SigningViewer> => {
  const [session] = await db
    .insert(sessions)
    .values({
      userId,
      token: crypto.randomUUID(),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning();

  return { userId, sessionId: session.id };
};

const confirm = async (viewer: SigningViewer, recipientId: number, password = "password") => {
  const { confirmationId } = await confirmWithPassword({
    subject: {
      purpose: IdentityConfirmationPurpose.SIGN,
      ...viewer,
      recipientId,
    },
    password,
    ip: "203.0.113.7",
  });

  return confirmationId;
};

const CONFIRMATION_REQUIRED = { code: "CONFIRMATION_REQUIRED" };
const WRONG_ACCOUNT = { code: "SIGNER_WRONG_ACCOUNT" };
const SIGN_IN_REQUIRED = { code: "SIGNER_SIGN_IN_REQUIRED" };

describe("completing as someone with an account", () => {
  it("records the signed-in member without requiring or claiming a fresh confirmation", async () => {
    const estate = await seedEstate();
    const contract = await sendContract(estate, estate.council.email);
    await expect(contract.complete()).rejects.toMatchObject(SIGN_IN_REQUIRED);
    await expect(contract.complete(await signIn(estate.owner.id))).rejects.toMatchObject(
      WRONG_ACCOUNT,
    );
    await contract.complete(await signIn(estate.council.id));
    const log = await contract.findCompletedLog();
    expect(log?.userId).toBe(estate.council.id);
    expect(log?.data).not.toHaveProperty("confirmedWith");
    expect((await contract.findRecipient())?.signingStatus).toBe(SigningStatus.SIGNED);
  });

  it.each([
    { name: "no fields", fields: [] },
    { name: "only a date", fields: [FieldType.DATE] },
    { name: "only initials", fields: [FieldType.INITIALS] },
  ])("needs a confirmation for a protected contract with $name", async ({ fields: fieldTypes }) => {
    const estate = await seedEstate();
    const contract = await sendContract(estate, estate.council.email, {
      fields: fieldTypes,
      requireCode: true,
    });
    const viewer = await signIn(estate.council.id);

    await db
      .update(fields)
      .set({
        inserted: true,
        customText: "SC",
      })
      .where(
        and(eq(fields.recipientId, contract.recipient.id), eq(fields.type, FieldType.INITIALS)),
      );

    await expect(contract.complete(viewer)).rejects.toMatchObject(CONFIRMATION_REQUIRED);
    expect((await contract.findRecipient())?.signingStatus).toBe(SigningStatus.NOT_SIGNED);

    await contract.complete(viewer, await confirm(viewer, contract.recipient.id));

    expect(await contract.findRecipient()).toMatchObject({
      signingStatus: SigningStatus.SIGNED,
      userId: estate.council.id,
    });

    expect(await contract.findCompletedLog()).toMatchObject({
      userId: estate.council.id,
      data: {
        confirmedWith: IdentityConfirmationMethod.PASSWORD,
      },
    });
  });

  it("takes having just signed in with a password or passkey, and keeps that it did", async () => {
    const estate = await seedEstate();
    const viewer = await signIn(estate.council.id);

    await recordSignIn({ ...viewer, method: IdentityConfirmationMethod.PASSKEY });

    // It isn't used up, so it does for the next contract too.
    for (const contract of [
      await sendContract(estate, estate.council.email, { requireCode: true }),
      await sendContract(estate, estate.council.email, { requireCode: true }),
    ]) {
      await contract.complete(viewer);

      expect((await contract.findCompletedLog())?.data).toMatchObject({
        confirmedWith: IdentityConfirmationMethod.PASSKEY,
        confirmedAtSignIn: true,
      });
    }
  });

  it("refuses a sign-in at another session, by another member or from too long ago", async () => {
    const estate = await seedEstate();
    const contract = await sendContract(estate, estate.council.email, { requireCode: true });
    const viewer = await signIn(estate.council.id);
    const otherSession = await signIn(estate.council.id);
    const otherViewer = await signIn(estate.owner.id);

    await recordSignIn({ ...otherSession, method: IdentityConfirmationMethod.PASSWORD });
    await recordSignIn({ ...otherViewer, method: IdentityConfirmationMethod.PASSWORD });

    await expect(contract.complete(viewer)).rejects.toMatchObject(CONFIRMATION_REQUIRED);
    await expect(contract.complete(otherViewer)).rejects.toMatchObject(WRONG_ACCOUNT);

    await db
      .update(identityConfirmations)
      .set({
        expiresAt: new Date(Date.now() - 1000),
      })
      .where(eq(identityConfirmations.sessionId, otherSession.sessionId));

    await expect(contract.complete(otherSession)).rejects.toMatchObject(CONFIRMATION_REQUIRED);
  });

  it("asks an admin for the same", async () => {
    const estate = await seedEstate();
    const contract = await sendContract(estate, estate.owner.email, { requireCode: true });

    await expect(contract.complete(await signIn(estate.owner.id))).rejects.toMatchObject(
      CONFIRMATION_REQUIRED,
    );
  });

  it("refuses a confirmation made for another contract, at another session or by another member", async () => {
    const estate = await seedEstate();
    const other = await seedTeamMember({
      estateId: estate.team.id,
      role: EstateMemberRole.COUNCIL,
    });
    const contract = await sendContract(estate, estate.council.email);
    const otherContract = await sendContract(estate, estate.council.email);
    const viewer = await signIn(estate.council.id);
    const otherSession = await signIn(estate.council.id);
    const otherViewer = await signIn(other.id);

    const attempts = [
      { viewer, confirmationId: await confirm(viewer, otherContract.recipient.id) },
      { viewer, confirmationId: await confirm(otherSession, contract.recipient.id) },
      { viewer, confirmationId: await confirm(otherViewer, contract.recipient.id) },
      { viewer, confirmationId: "made-up" },
    ];

    for (const attempt of attempts) {
      await expect(contract.complete(attempt.viewer, attempt.confirmationId)).rejects.toMatchObject(
        CONFIRMATION_REQUIRED,
      );
    }

    const ownConfirmation = await confirm(viewer, contract.recipient.id);

    await expect(contract.complete(otherViewer, ownConfirmation)).rejects.toMatchObject(
      WRONG_ACCOUNT,
    );
    await expect(contract.complete(undefined, ownConfirmation)).rejects.toMatchObject(
      SIGN_IN_REQUIRED,
    );
    expect((await contract.findRecipient())?.signingStatus).toBe(SigningStatus.NOT_SIGNED);
  });

  it("refuses an expired or used confirmation", async () => {
    const estate = await seedEstate();
    const contract = await sendContract(estate, estate.council.email);
    const viewer = await signIn(estate.council.id);
    const confirmationId = await confirm(viewer, contract.recipient.id);

    const change = async (values: Partial<typeof identityConfirmations.$inferInsert>) => {
      await db
        .update(identityConfirmations)
        .set(values)
        .where(eq(identityConfirmations.id, confirmationId));
    };

    await change({ expiresAt: new Date(Date.now() - 1000) });
    await expect(contract.complete(viewer, confirmationId)).rejects.toMatchObject(
      CONFIRMATION_REQUIRED,
    );

    await change({ expiresAt: new Date(Date.now() + 60_000), usedAt: new Date() });
    await expect(contract.complete(viewer, confirmationId)).rejects.toMatchObject(
      CONFIRMATION_REQUIRED,
    );

    await change({ usedAt: null });
    await contract.complete(viewer, confirmationId);
  });

  it("gives the confirmation back when the contract could not be completed", async () => {
    const estate = await seedEstate();
    const contract = await sendContract(estate, estate.council.email, {
      fields: [FieldType.INITIALS],
    });
    const viewer = await signIn(estate.council.id);
    const confirmationId = await confirm(viewer, contract.recipient.id);

    await expect(contract.complete(viewer, confirmationId)).rejects.toThrow();

    await db
      .update(fields)
      .set({
        inserted: true,
        customText: "SC",
      })
      .where(eq(fields.recipientId, contract.recipient.id));

    await contract.complete(viewer, confirmationId);
  });

  it("refuses a member before their turn, and takes the same confirmation once it comes", async () => {
    const estate = await seedEstate();
    const { document, recipients: signers } = await seedPendingDocumentWithFullFields({
      owner: estate.owner,
      estateId: estate.team.id,
      recipients: [seedTestEmail(), estate.council.email],
      recipientsCreateOptions: [{ signingOrder: 1 }, { signingOrder: 2 }],
      fields: [],
    });
    const [first, second] = signers;
    const id = { type: "envelopeId", id: document.id } as const;
    const viewer = await signIn(estate.council.id);
    const confirmationId = await confirm(viewer, second.id);
    const completeAsMember = async () =>
      await completeDocumentWithToken({
        token: second.token,
        id,
        viewer,
        confirmationId,
        agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
      });

    await db
      .update(documentMetas)
      .set({
        signingOrder: DocumentSigningOrder.SEQUENTIAL,
      })
      .where(eq(documentMetas.id, document.documentMetaId));

    await expect(completeAsMember()).rejects.toMatchObject({ code: "RECIPIENT_OUT_OF_TURN" });

    await completeDocumentWithToken({
      token: first.token,
      id,
      agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
    });
    await completeAsMember();
  });

  it("refuses someone whose membership ended or account was switched off after they confirmed", async () => {
    const estate = await seedEstate();
    const contract = await sendContract(estate, estate.council.email);
    const viewer = await signIn(estate.council.id);
    const confirmationId = await confirm(viewer, contract.recipient.id);

    const end = async (endedAt: Date | null) =>
      await db
        .update(estateMembers)
        .set({
          endedAt,
        })
        .where(eq(estateMembers.userId, estate.council.id));

    await end(new Date());
    await expect(contract.complete(viewer, confirmationId)).rejects.toMatchObject(WRONG_ACCOUNT);
    await expect(contract.complete()).rejects.toMatchObject(SIGN_IN_REQUIRED);
    await expect(contract.reject(estate.council.id)).rejects.toMatchObject(WRONG_ACCOUNT);

    await end(null);
    await db
      .update(users)
      .set({
        banned: true,
      })
      .where(eq(users.id, estate.council.id));
    await expect(contract.complete(viewer, confirmationId)).rejects.toMatchObject(WRONG_ACCOUNT);
    expect((await contract.findRecipient())?.signingStatus).toBe(SigningStatus.NOT_SIGNED);
  });
});

describe("rejecting as someone with an account", () => {
  it("needs them to be signed in, and stores their account", async () => {
    const estate = await seedEstate();
    const contract = await sendContract(estate, estate.council.email);

    await expect(contract.reject()).rejects.toMatchObject(SIGN_IN_REQUIRED);
    await expect(contract.reject(estate.owner.id)).rejects.toMatchObject(WRONG_ACCOUNT);

    await contract.reject(estate.council.id);

    expect(await contract.findRecipient()).toMatchObject({
      signingStatus: SigningStatus.REJECTED,
      userId: estate.council.id,
    });
  });
});

describe("a vendor", () => {
  it("signs with the link alone, signed out or in to another account", async () => {
    const estate = await seedEstate();

    for (const viewer of [undefined, await signIn(estate.council.id)]) {
      const contract = await sendContract(estate, seedTestEmail());

      await contract.complete(viewer);

      expect(await contract.findRecipient()).toMatchObject({
        signingStatus: SigningStatus.SIGNED,
        userId: null,
      });

      const log = await contract.findCompletedLog();

      expect(log).toBeDefined();
      expect(log?.data).not.toHaveProperty("confirmedWith");
    }
  });

  it("is someone whose only account is in another team", async () => {
    const estate = await seedEstate();
    const { user } = await seedUser();
    const contract = await sendContract(estate, user.email);

    await contract.complete();
  });

  it("cannot complete once their deadline has passed", async () => {
    const estate = await seedEstate();
    const contract = await sendContract(estate, seedTestEmail());

    const setExpiresAt = async (expiresAt: Date) =>
      await db
        .update(recipients)
        .set({
          expiresAt,
        })
        .where(eq(recipients.id, contract.recipient.id));

    await setExpiresAt(new Date(Date.now() - 1000));
    await expect(contract.complete()).rejects.toMatchObject({ code: "RECIPIENT_EXPIRED" });
    expect((await contract.findRecipient())?.signingStatus).toBe(SigningStatus.NOT_SIGNED);

    await setExpiresAt(new Date(Date.now() + 60_000));
    await contract.complete();
    expect((await contract.findRecipient())?.signingStatus).toBe(SigningStatus.SIGNED);
  });

  it("cannot complete without an email, which would hide who they are", async () => {
    const estate = await seedEstate();
    const contract = await sendContract(estate, "");

    await expect(contract.complete()).rejects.toMatchObject({ code: "RECIPIENT_EMAIL_MISSING" });
  });
});

describe("findRecipientAccess", () => {
  it("asks a vendor to sign in as themselves when the contract needs an account", async () => {
    const estate = await seedEstate();
    const { user: vendor } = await seedUser();
    const withAccount = await sendContract(estate, vendor.email);
    const withoutAccount = await sendContract(estate, seedTestEmail());

    for (const { envelopeId } of [withAccount, withoutAccount]) {
      await db
        .update(envelopes)
        .set({
          authOptions: createDocumentAuthOptions({
            globalAccessAuth: ["ACCOUNT"],
          }),
        })
        .where(eq(envelopes.id, envelopeId));
    }

    expect(await withAccount.accessFor()).toBe("SIGN_IN");
    expect(await withoutAccount.accessFor()).toBe("SIGN_IN");
    expect(await withAccount.accessFor(vendor.id)).toBe("ALLOWED");
    expect(await withoutAccount.accessFor(vendor.id)).toBe("WRONG_ACCOUNT");
  });

  it("finds the member whatever the case or spaces of the email", async () => {
    const estate = await seedEstate();
    const contract = await sendContract(estate, ` ${estate.council.email.toUpperCase()} `);

    expect(await contract.accessFor()).toBe("SIGN_IN");
    expect(await contract.accessFor(estate.owner.id)).toBe("WRONG_ACCOUNT");
    expect(await contract.accessFor(estate.council.id)).toBe("ALLOWED");
  });

  it("asks someone invited after the contract was sent to join first", async () => {
    const estate = await seedEstate();
    const email = seedTestEmail();
    const contract = await sendContract(estate, email);

    expect(await contract.accessFor()).toBe("ALLOWED");

    await seedInvite({
      email: email.toUpperCase(),
      estateId: estate.team.id,
      expiresAt: new Date(Date.now() - 1000),
    });

    expect(await contract.accessFor()).toBe("SIGN_IN");
    expect(await contract.accessFor(estate.council.id)).toBe("WRONG_ACCOUNT");
    await expect(contract.complete()).rejects.toMatchObject(SIGN_IN_REQUIRED);
  });

  it("treats someone who declined their invite as a vendor", async () => {
    const estate = await seedEstate();
    const email = seedTestEmail();
    const contract = await sendContract(estate, email);

    await seedInvite({
      email,
      estateId: estate.team.id,
      status: EstateMemberInviteStatus.DECLINED,
    });

    expect(await contract.accessFor()).toBe("ALLOWED");
  });

  it("keeps the contract with the linked member when their email changes", async () => {
    const estate = await seedEstate();
    const contract = await sendContract(estate, estate.council.email);

    await db
      .update(recipients)
      .set({
        userId: estate.council.id,
      })
      .where(eq(recipients.id, contract.recipient.id));
    await db
      .update(users)
      .set({
        email: seedTestEmail(),
      })
      .where(eq(users.id, estate.council.id));

    expect(await contract.accessFor()).toBe("SIGN_IN");
    expect(await contract.accessFor(estate.council.id)).toBe("ALLOWED");
  });

  it("still opens what someone signed by link before they joined", async () => {
    const estate = await seedEstate();
    const email = seedTestEmail();
    const contract = await sendContract(estate, email);

    await contract.complete();
    await seedInvite({ email, estateId: estate.team.id });

    expect(await contract.accessFor()).toBe("ALLOWED");
    await expect(contract.complete()).rejects.toThrow();
  });
});
