import { DocumentStatus, RecipientRole, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopeAttachments, envelopes } from "../../../../db/schema/index";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedTestEmail } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import {
  assertAccepted,
  findFields,
  seedEditorDocument,
  sendEditorDocument,
  toFieldInput,
} from "../testing/editor-document.server";
import { createEnvelopeItemsFromUpload } from "./create-envelope-items-from-upload.server";
import { createEnvelopeRecipients } from "./create-envelope-recipients.server";
import { lockDraftEnvelope } from "./lock-draft-envelope.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const seedSentDocument = async () => {
  const document = await seedEditorDocument();

  await db.insert(envelopeAttachments).values({
    envelopeId: document.envelopeId,
    label: "Terms",
    data: "https://example.com/terms",
    type: "link",
  });

  assertAccepted(await sendEditorDocument(document));

  const agent = await seedTeamMember({ teamId: document.team.id, role: TeamMemberRole.AGENT });

  return { ...document, agent };
};

type SentDocument = Awaited<ReturnType<typeof seedSentDocument>>;

/** Everything about a document that decides what people sign. */
const readContract = async (envelopeId: string) =>
  await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    with: {
      documentMeta: true,
      recipients: true,
      fields: true,
      contents: true,
      envelopeItems: true,
      envelopeAttachments: true,
    },
  });

const storedFieldsOf = async ({ envelopeId }: SentDocument) =>
  (await findFields(envelopeId)).map(toFieldInput);

const signerInput = ({ signers: [signer] }: SentDocument) => ({
  id: signer.id,
  email: signer.email,
  name: signer.name,
  role: signer.role,
  signingOrder: 1,
});

type Write = {
  name: string;
  mutation: string;
  input: (document: SentDocument) => Promise<object> | object;
};

const WRITES: Array<Write> = [
  {
    name: "saving the signers unchanged",
    mutation: "envelope.setRecipients",
    input: (document) => ({
      envelopeType: "DOCUMENT",
      recipients: [signerInput(document)],
    }),
  },
  {
    name: "adding a signer",
    mutation: "envelope.setRecipients",
    input: (document) => ({
      envelopeType: "DOCUMENT",
      recipients: [
        signerInput(document),
        { email: seedTestEmail(), name: "Late", role: RecipientRole.SIGNER, signingOrder: 2 },
      ],
    }),
  },
  {
    name: "removing the signers",
    mutation: "envelope.setRecipients",
    input: () => ({
      envelopeType: "DOCUMENT",
      recipients: [],
    }),
  },
  {
    name: "moving a field",
    mutation: "envelope.setFields",
    input: async (document) => ({
      envelopeType: "DOCUMENT",
      fields: (await storedFieldsOf(document)).map((field) => ({ ...field, positionY: 50 })),
    }),
  },
  {
    name: "removing the fields",
    mutation: "envelope.setFields",
    input: () => ({
      envelopeType: "DOCUMENT",
      fields: [],
    }),
  },
  {
    name: "changing the page contents",
    mutation: "envelope.setContents",
    input: () => ({
      contents: [],
    }),
  },
  {
    name: "renaming a file",
    mutation: "envelope.updateItems",
    input: ({ item }) => ({
      data: [{ envelopeItemId: item.id, title: "Other terms" }],
    }),
  },
  {
    name: "deleting a file",
    mutation: "envelopeItem.delete",
    input: ({ item }) => ({
      id: item.id,
    }),
  },
  {
    name: "renaming the document",
    mutation: "envelope.update",
    input: () => ({
      data: {
        title: "Other terms",
      },
    }),
  },
  {
    name: "changing who may open it",
    mutation: "envelope.update",
    input: () => ({
      data: {
        globalAccessAuth: ["ACCOUNT"],
      },
    }),
  },
  {
    name: "letting a signer name the next one",
    mutation: "envelope.update",
    input: () => ({
      meta: {
        allowDictateNextSigner: true,
      },
    }),
  },
  {
    name: "changing the message and a reminder together",
    mutation: "envelope.update",
    input: () => ({
      meta: {
        message: "Please sign today",
        reminderSettings: null,
      },
    }),
  },
  {
    name: "adding an attachment",
    mutation: "envelopeAttachment.create",
    input: () => ({
      data: {
        label: "More",
        data: "https://example.com/more",
      },
    }),
  },
  {
    name: "sending it again as if it were a draft",
    mutation: "envelope.distribute",
    input: () => ({}),
  },
];

describe("a sent document", () => {
  it.each(WRITES)("refuses $name, for an agent and an admin", async ({ mutation, input }) => {
    const document = await seedSentDocument();
    const before = await readContract(document.envelopeId);

    for (const userId of [document.agent.id, document.owner.id]) {
      const result = await callFateAs(userId, {
        kind: "mutation",
        name: mutation,
        input: {
          teamId: document.team.id,
          envelopeId: document.envelopeId,
          ...(await input(document)),
        },
        select: ["id"],
      });

      expect(refusalCodeOf(result)).toBe("ENVELOPE_LOCKED");
    }

    expect(await readContract(document.envelopeId)).toEqual(before);
  });

  it("keeps its attachments", async () => {
    const document = await seedSentDocument();
    const attachment = assertFound(
      await db.query.envelopeAttachments.findFirst({
        where: eq(envelopeAttachments.envelopeId, document.envelopeId),
      }),
      "attachment",
    );

    const result = await callFateAs(document.owner.id, {
      kind: "mutation",
      name: "envelopeAttachment.delete",
      input: {
        teamId: document.team.id,
        id: attachment.id,
      },
      select: ["id"],
    });

    expect(refusalCodeOf(result)).toBe("ENVELOPE_LOCKED");
    expect(await db.$count(envelopeAttachments, eq(envelopeAttachments.id, attachment.id))).toBe(1);
  });

  it("refuses a signer added by AI detection and an uploaded file", async () => {
    const document = await seedSentDocument();
    const before = await readContract(document.envelopeId);
    const metadata = { requestMetadata: {}, source: "app", auth: "session" } as const;

    await expect(
      createEnvelopeRecipients({
        userId: document.owner.id,
        teamId: document.team.id,
        id: {
          type: "envelopeId",
          id: document.envelopeId,
        },
        recipients: [{ email: seedTestEmail(), name: "Found", role: RecipientRole.SIGNER }],
        requestMetadata: metadata,
      }),
    ).rejects.toMatchObject({ code: "ENVELOPE_LOCKED" });

    await expect(
      createEnvelopeItemsFromUpload({
        user: {
          ...document.owner,
          twoFactorEnabled: false,
          signature: null,
          banned: false,
        },
        teamId: document.team.id,
        envelopeId: document.envelopeId,
        files: [new File(["%PDF-1.7"], "more.pdf", { type: "application/pdf" })],
        metadata,
      }),
    ).rejects.toMatchObject({ code: "ENVELOPE_LOCKED" });

    expect(await readContract(document.envelopeId)).toEqual(before);
  });

  it("can still move to a folder and change its reminders", async () => {
    const document = await seedSentDocument();
    const reminderSettings = {
      sendAfter: { unit: "day", amount: 2 },
      repeatEvery: { unit: "day", amount: 3 },
    };

    const result = await callFateAs(document.agent.id, {
      kind: "mutation",
      name: "envelope.update",
      input: {
        teamId: document.team.id,
        envelopeId: document.envelopeId,
        data: {
          folderId: null,
        },
        meta: {
          reminderSettings,
        },
      },
      select: ["id"],
    });

    expect(result).toMatchObject({ ok: true });
    expect((await readContract(document.envelopeId))?.documentMeta).toMatchObject({
      reminderSettings,
    });
  });
});

const deleteOne = async (userId: number, { team, envelopeId }: SentDocument) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.delete",
    input: {
      teamId: team.id,
      id: `${team.id}:${envelopeId}`,
    },
    select: ["id"],
  });

describe("deleting", () => {
  it.each([
    DocumentStatus.PENDING,
    DocumentStatus.COMPLETED,
    DocumentStatus.REJECTED,
    DocumentStatus.CANCELLED,
  ])("refuses a %s document, for an agent and an admin", async (status) => {
    const document = await seedSentDocument();

    await db
      .update(envelopes)
      .set({
        status,
      })
      .where(eq(envelopes.id, document.envelopeId));

    const before = await readContract(document.envelopeId);

    for (const userId of [document.agent.id, document.owner.id]) {
      expect((await deleteOne(userId, document)).ok).toBe(false);

      const adminDelete = await callFateAs(document.owner.id, {
        kind: "mutation",
        name: "adminDocument.delete",
        input: {
          id: document.envelopeId,
          reason: "Clean up",
        },
        select: ["id"],
      });

      expect(adminDelete.ok).toBe(false);
    }

    expect(await readContract(document.envelopeId)).toEqual(before);
  });

  it("removes only the drafts of a bulk selection", async () => {
    const sent = await seedSentDocument();
    const { envelopeId: draftId } = await seedEditorDocument();

    await db
      .update(envelopes)
      .set({
        teamId: sent.team.id,
      })
      .where(eq(envelopes.id, draftId));

    const result = await callFateAs(sent.agent.id, {
      kind: "mutation",
      name: "envelope.bulkDelete",
      input: {
        teamId: sent.team.id,
        envelopeIds: [draftId, sent.envelopeId],
      },
      select: ["count", "failedIds"],
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        count: 1,
        failedIds: [sent.envelopeId],
      },
    });
    expect(await readContract(draftId)).toBeUndefined();
    expect(await readContract(sent.envelopeId)).toMatchObject({
      status: DocumentStatus.PENDING,
      deletedAt: null,
    });
  });
});

describe("lockDraftEnvelope", () => {
  // An edit reads the draft, then waits for the lock while the document is sent.
  it("decides from the status it finds once it holds the lock", async () => {
    const document = await seedEditorDocument();

    expect(
      await db.transaction(async (tx) => await lockDraftEnvelope(tx, document.envelopeId)),
    ).toMatchObject({ status: DocumentStatus.DRAFT });

    assertAccepted(await sendEditorDocument(document));

    await expect(
      db.transaction(async (tx) => await lockDraftEnvelope(tx, document.envelopeId)),
    ).rejects.toMatchObject({ code: "ENVELOPE_LOCKED" });
  });
});
