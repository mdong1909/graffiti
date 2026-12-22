import {
  DocumentSigningOrder,
  FieldType,
  IdentityConfirmationPurpose,
  RecipientRole,
  SendStatus,
  SigningStatus,
  TeamMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import {
  cscCredentials,
  cscSessions,
  documentAuditLogs,
  documentMetas,
  envelopes,
  fields,
  identityConfirmations,
  recipients,
  sessions,
  signatures,
} from "../../../../db/schema/index";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { confirmWithPassword } from "../../../server/auth/identity-confirmation";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { endMemberships } from "../../../server/team/end-memberships";
import { completeDocumentWithToken } from "../signing/complete-document-with-token.server";
import { findRecipientAccess } from "../signing/recipient-access.server";
import { rejectDocumentWithToken } from "../signing/reject-document-with-token.server";
import type { SigningViewer } from "../signing/signer-account.server";
import {
  assertAccepted,
  fieldNamed,
  findFields,
  seedEditorDocument,
  sendEditorDocument,
  signatureAt,
  signField,
} from "../testing/editor-document.server";
import type { EditorDocument } from "../testing/editor-document.server";
import {
  findRecipientCertificateLogs,
  getDocumentCertificateAuditLogs,
} from "./get-document-certificate-audit-logs.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const METADATA = { requestMetadata: {}, source: "app", auth: "session" } as const;

const note = (name: string, positionY: number) => ({
  type: FieldType.TEXT,
  positionY,
  externalId: name,
  fieldMeta: {
    type: "text",
  },
});

/** A contract out for a council member to sign and then a vendor, in order unless told otherwise. */
const seedContract = async (
  signingOrder: DocumentSigningOrder = DocumentSigningOrder.SEQUENTIAL,
) => {
  const { emailsTo } = runJobsInProcess({ hold: ["internal.seal-document"] });
  const document = await seedEditorDocument([
    [signatureAt(5), note("note", 20), note("kept", 35)],
    [signatureAt(50)],
  ]);
  const { team, envelopeId, signers } = document;
  const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

  await db
    .update(recipients)
    .set({
      email: council.email,
      name: council.name ?? "",
      userId: council.id,
    })
    .where(eq(recipients.id, signers[0].id));

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
    }),
    "envelope",
  );

  await db
    .update(documentMetas)
    .set({
      signingOrder,
    })
    .where(eq(documentMetas.id, envelope.documentMetaId));

  assertAccepted(await sendEditorDocument(document));

  return { ...document, agent, council, emailsTo };
};

type Contract = Awaited<ReturnType<typeof seedContract>>;

const switchOff = async (userId: number) => {
  await endMemberships({
    userIds: [userId],
    requestMetadata: METADATA,
  });
};

const seedStuckContract = async (signingOrder?: DocumentSigningOrder) => {
  const contract = await seedContract(signingOrder);

  await switchOff(contract.council.id);

  return contract;
};

const findRecipients = async ({ envelopeId }: Pick<EditorDocument, "envelopeId">) =>
  await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, envelopeId),
    orderBy: asc(recipients.signingOrder),
  });

const replace = async (
  contract: Contract,
  {
    userId = contract.agent.id,
    signer = 0,
    email = seedTestEmail(),
  }: { userId?: number; signer?: number; email?: string } = {},
) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.replaceSigner",
    input: {
      teamId: contract.team.id,
      envelopeId: contract.envelopeId,
      recipientId: contract.signers[signer].id,
      name: "New Signer",
      email,
    },
    select: ["id"],
  });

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

const confirm = async (viewer: SigningViewer, recipientId: number) => {
  const { confirmationId } = await confirmWithPassword({
    subject: {
      purpose: IdentityConfirmationPurpose.SIGN,
      ...viewer,
      recipientId,
    },
    password: "password",
    ip: "203.0.113.7",
  });

  return confirmationId;
};

describe("envelope.replaceSigner", () => {
  it("refuses a council member and someone from another team, even for a signer who left", async () => {
    const contract = await seedStuckContract();
    const council = await seedTeamMember({
      teamId: contract.team.id,
      role: TeamMemberRole.COUNCIL,
    });
    const { user: outsider } = await seedUser();
    const before = await findRecipients(contract);

    expect(refusalCodeOf(await replace(contract, { userId: council.id }))).toBe("UNAUTHORIZED");
    expect((await replace(contract, { userId: outsider.id })).ok).toBe(false);

    expect(await findRecipients(contract)).toEqual(before);
  });

  it("refuses an active member and a vendor, who can still sign", async () => {
    const contract = await seedContract();
    const before = await findRecipients(contract);

    for (const signer of [0, 1]) {
      for (const userId of [contract.agent.id, contract.owner.id]) {
        expect(refusalCodeOf(await replace(contract, { userId, signer }))).toBe(
          "RECIPIENT_STILL_ACTIVE",
        );
      }
    }

    expect(await findRecipients(contract)).toEqual(before);
  });

  it.each([SigningStatus.SIGNED, SigningStatus.REJECTED])(
    "refuses once the person who left has %s",
    async (signingStatus) => {
      const contract = await seedStuckContract();

      await db
        .update(recipients)
        .set({
          signingStatus,
        })
        .where(eq(recipients.id, contract.signers[0].id));

      const before = await findRecipients(contract);

      expect(refusalCodeOf(await replace(contract))).toBe("RECIPIENT_ALREADY_ACTED");
      expect(await findRecipients(contract)).toEqual(before);
    },
  );

  it("refuses someone already on the contract, and someone who also left", async () => {
    const contract = await seedStuckContract();
    const alsoLeft = await seedTeamMember({ teamId: contract.team.id });

    await switchOff(alsoLeft.id);

    const before = await findRecipients(contract);

    expect(
      refusalCodeOf(await replace(contract, { email: contract.signers[1].email.toUpperCase() })),
    ).toBe("RECIPIENT_ALREADY_ON_DOCUMENT");
    expect(refusalCodeOf(await replace(contract, { email: alsoLeft.email }))).toBe(
      "REPLACEMENT_SWITCHED_OFF",
    );
    expect(await findRecipients(contract)).toEqual(before);
  });

  it("refuses once the contract is cancelled", async () => {
    const contract = await seedStuckContract();

    assertAccepted(
      await callFateAs(contract.agent.id, {
        kind: "mutation",
        name: "envelope.cancel",
        input: {
          teamId: contract.team.id,
          envelopeId: contract.envelopeId,
        },
        select: ["id"],
      }),
    );

    expect(refusalCodeOf(await replace(contract))).toBe("INVALID_REQUEST");
  });

  it("gives a vendor the place, with a new link, and lets them sign", async () => {
    const contract = await seedStuckContract();
    const [previous] = await findRecipients(contract);
    const email = seedTestEmail();

    assertAccepted(await replace(contract, { email }));

    const [current, next] = await findRecipients(contract);

    expect(current).toMatchObject({
      id: previous.id,
      name: "New Signer",
      email,
      userId: null,
      role: RecipientRole.SIGNER,
      signingOrder: previous.signingOrder,
      signingStatus: SigningStatus.NOT_SIGNED,
    });
    expect(current.token).not.toBe(previous.token);
    expect(contract.emailsTo(email)).toHaveLength(1);
    expect(contract.emailsTo(next.email)).toEqual([]);

    const signature = assertFound(
      (await findFields(contract.envelopeId)).find(
        (field) => field.recipientId === current.id && field.type === FieldType.SIGNATURE,
      ),
      "signature field",
    );

    await signField(current.token, signature.id, { type: FieldType.SIGNATURE, value: "New" });

    for (const name of ["note", "kept"]) {
      await signField(current.token, fieldNamed(await findFields(contract.envelopeId), name).id, {
        type: FieldType.TEXT,
        value: "Mine",
      });
    }

    await completeDocumentWithToken({
      token: current.token,
      id: {
        type: "envelopeId",
        id: contract.envelopeId,
      },
    });

    expect((await findRecipients(contract))[0].signingStatus).toBe(SigningStatus.SIGNED);
    expect(contract.emailsTo(next.email)).toHaveLength(1);
  });

  it("makes a member who takes over sign in and confirm", async () => {
    const contract = await seedStuckContract();
    const member = await seedTeamMember({ teamId: contract.team.id });

    assertAccepted(await replace(contract, { email: member.email }));

    const [current] = await findRecipients(contract);
    const viewer = await signIn(member.id);
    const complete = async (signedIn?: SigningViewer, confirmationId?: string) =>
      await completeDocumentWithToken({
        token: current.token,
        id: {
          type: "envelopeId",
          id: contract.envelopeId,
        },
        viewer: signedIn,
        confirmationId,
      });

    // Signatures aside, so that only the confirmation stands in the way.
    await db.delete(fields).where(eq(fields.recipientId, current.id));

    expect(current.userId).toBe(member.id);
    await expect(complete()).rejects.toMatchObject({ code: "SIGNER_SIGN_IN_REQUIRED" });
    await expect(complete(viewer)).rejects.toMatchObject({ code: "CONFIRMATION_REQUIRED" });
    await complete(viewer, await confirm(viewer, current.id));
    expect((await findRecipients(contract))[0].signingStatus).toBe(SigningStatus.SIGNED);
  });

  it("doesn't email someone whose turn comes later", async () => {
    const contract = await seedContract();
    const later = await seedTeamMember({ teamId: contract.team.id });

    await db
      .update(recipients)
      .set({
        email: later.email,
        userId: later.id,
      })
      .where(eq(recipients.id, contract.signers[1].id));
    await switchOff(later.id);

    const email = seedTestEmail();

    assertAccepted(await replace(contract, { signer: 1, email }));

    expect((await findRecipients(contract))[1]).toMatchObject({
      email,
      sendStatus: SendStatus.NOT_SENT,
      sentAt: null,
    });
    expect(contract.emailsTo(email)).toEqual([]);
  });

  it("clears what the previous person filled in, but not what an assistant did for them", async () => {
    const contract = await seedContract();
    const [previous, assistant] = await findRecipients(contract);
    const stored = await findFields(contract.envelopeId);
    const ownNote = fieldNamed(stored, "note");
    const assistedNote = fieldNamed(stored, "kept");
    const signature = assertFound(
      stored.find((field) => field.recipientId === previous.id && field.type === "SIGNATURE"),
      "signature field",
    );

    await signField(previous.token, signature.id, { type: FieldType.SIGNATURE, value: "Old" });
    await signField(previous.token, ownNote.id, { type: FieldType.TEXT, value: "Old words" });

    // An assistant fills in fields of the signers after them.
    await db
      .update(recipients)
      .set({
        role: RecipientRole.ASSISTANT,
        signingOrder: 0,
      })
      .where(eq(recipients.id, assistant.id));
    await signField(assistant.token, assistedNote.id, {
      type: FieldType.TEXT,
      value: "Unit 12-34",
    });

    await switchOff(contract.council.id);
    assertAccepted(await replace(contract));

    const after = await findFields(contract.envelopeId);

    expect(after.map(({ id, recipientId }) => ({ id, recipientId }))).toEqual(
      stored.map(({ id, recipientId }) => ({ id, recipientId })),
    );
    expect(fieldNamed(after, "note")).toMatchObject({ inserted: false, customText: "" });
    expect(after.find(({ id }) => id === signature.id)).toMatchObject({ inserted: false });
    expect(await db.$count(signatures, eq(signatures.recipientId, previous.id))).toBe(0);
    expect(fieldNamed(after, "kept")).toMatchObject({ inserted: true, customText: "Unit 12-34" });
  });

  it("stops the old link and everything the previous person had proved", async () => {
    const contract = await seedContract();
    const [previous] = await findRecipients(contract);
    const viewer = await signIn(contract.council.id);
    const id = { type: "envelopeId", id: contract.envelopeId } as const;

    await confirm(viewer, previous.id);
    await db.insert(cscSessions).values({
      envelopeId: contract.envelopeId,
      recipientId: previous.id,
      signingTime: new Date(),
      itemsJson: [],
    });
    await db.insert(cscCredentials).values({
      recipientId: previous.id,
      providerId: "test",
      credentialId: "old",
      signatureAlgorithm: "1.2.840.113549.1.1.11",
      keyType: "RSA",
      digestAlgorithm: "SHA-256",
    });
    await switchOff(contract.council.id);
    assertAccepted(await replace(contract));

    const [current] = await findRecipients(contract);
    const [field] = await findFields(contract.envelopeId);

    expect(await findRecipientAccess({ token: previous.token, viewerId: undefined })).toBeNull();
    await expect(
      signField(previous.token, field.id, { type: FieldType.SIGNATURE, value: "Old" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(completeDocumentWithToken({ token: previous.token, id })).rejects.toThrow();
    await expect(
      rejectDocumentWithToken({ token: previous.token, id, reason: "Too late" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    expect((await findRecipients(contract))[0]).toEqual(current);

    for (const table of [identityConfirmations, cscSessions, cscCredentials]) {
      expect(await db.$count(table, eq(table.recipientId, previous.id))).toBe(0);
    }
  });

  it("records who was replaced, by whom and by who, and keeps them apart on the certificate", async () => {
    const contract = await seedContract();
    const [previous] = await findRecipients(contract);

    await db.insert(documentAuditLogs).values({
      envelopeId: contract.envelopeId,
      type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_OPENED,
      data: {
        recipientId: previous.id,
        recipientEmail: previous.email,
        recipientName: previous.name,
        recipientRole: previous.role,
        accessAuth: [],
      },
    });

    const opened = async () => {
      const [recipient] = await findRecipients(contract);
      const logs = await getDocumentCertificateAuditLogs({ envelopeId: contract.envelopeId });

      return findRecipientCertificateLogs(logs, recipient);
    };

    expect((await opened()).opened).not.toBeNull();

    await switchOff(contract.council.id);

    const email = seedTestEmail();

    assertAccepted(await replace(contract, { email }));

    const log = await db.query.documentAuditLogs.findFirst({
      where: eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_REPLACED),
      orderBy: (table, { desc }) => desc(table.createdAt),
    });

    expect(log).toMatchObject({
      envelopeId: contract.envelopeId,
      userId: contract.agent.id,
      data: {
        recipientName: "New Signer",
        recipientEmail: email,
        previousRecipientName: previous.name,
        previousRecipientEmail: previous.email,
      },
    });

    const current = await opened();

    expect(current.opened).toBeNull();
    expect(current.emailed?.data.recipientEmail).toBe(email);
    expect(current.sent?.id).toBe(log?.id);
  });
});

describe("Envelope.leftRecipientIds", () => {
  it("names the signer an agent has to replace, until they are replaced", async () => {
    const contract = await seedContract();
    const read = async () => {
      const result = await callFateAs(contract.agent.id, {
        kind: "query",
        name: "envelope",
        args: {
          teamId: contract.team.id,
          id: contract.envelopeId,
        },
        select: ["leftRecipientIds"],
      });

      return result.ok ? result.data : result.error;
    };

    expect(await read()).toMatchObject({ leftRecipientIds: "[]" });

    await switchOff(contract.council.id);
    expect(await read()).toMatchObject({ leftRecipientIds: `[${contract.signers[0].id}]` });

    assertAccepted(await replace(contract));
    expect(await read()).toMatchObject({ leftRecipientIds: "[]" });
  });
});
