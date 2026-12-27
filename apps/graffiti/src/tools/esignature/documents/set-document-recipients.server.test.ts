import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { SignatureLevel } from "@graffiti/shared/types/signature-level.ts";
import type { TSignatureLevel } from "@graffiti/shared/types/signature-level.ts";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopes, recipients } from "../../../../db/schema/index";
import { seedBlankDocument } from "../../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { findFields, seedEditorDocument, signatureAt } from "../testing/editor-document.server";
import type { EditorDocument } from "../testing/editor-document.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const findRecipients = async (envelopeId: string) =>
  await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, envelopeId),
    orderBy: asc(recipients.id),
  });

// The request schema has no `accessAuth`, so the editor never sends it.
const toInput = (recipient: Recipient) => ({
  id: recipient.id,
  email: recipient.email,
  name: recipient.name,
  role: recipient.role,
  signingOrder: recipient.signingOrder ?? undefined,
});

const saveRecipients = async (
  { owner, team, envelopeId }: Pick<EditorDocument, "owner" | "team" | "envelopeId">,
  inputs: Array<Partial<ReturnType<typeof toInput>>>,
) =>
  await callFateAs(owner.id, {
    kind: "mutation",
    name: "envelope.setRecipients",
    input: {
      estateId: team.id,
      envelopeId,
      recipients: inputs,
    },
    select: ["id"],
  });

const seedWithSignatureLevel = async (signatureLevel: TSignatureLevel) => {
  const { user: owner, team } = await seedUser();
  const { id: envelopeId } = await seedBlankDocument(owner, team.id);
  const document = { owner, team, envelopeId };

  await db
    .update(envelopes)
    .set({
      signatureLevel,
    })
    .where(eq(envelopes.id, envelopeId));

  return {
    /** Saves the stored recipients with one more for each of `signingOrders`. */
    addRecipients: async (signingOrders: Array<number | undefined>) =>
      await saveRecipients(document, [
        ...(await findRecipients(document.envelopeId)).map(toInput),
        ...signingOrders.map((signingOrder) => ({
          email: seedTestEmail(),
          name: "Signer",
          role: RecipientRole.SIGNER,
          signingOrder,
        })),
      ]),
    findOrders: async () =>
      (await findRecipients(document.envelopeId)).map(({ signingOrder }) => signingOrder),
  };
};

describe("envelope.setRecipients", () => {
  // Someone whose id was lost would be removed and made again, with a signing link nobody has been sent.
  it("keeps a signer's row and link when they're saved again under their id", async () => {
    const { user: owner, team } = await seedUser();
    const { id: envelopeId } = await seedBlankDocument(owner, team.id);
    const document = { owner, team, envelopeId };

    await saveRecipients(document, [
      { email: "alice@example.com", name: "Alice", role: RecipientRole.SIGNER },
    ]);

    const [alice] = await findRecipients(envelopeId);

    await saveRecipients(document, [
      { ...toInput(alice), name: "Alicia" },
      { email: "bob@example.com", name: "Bob", role: RecipientRole.SIGNER },
    ]);

    expect(await findRecipients(envelopeId)).toMatchObject([
      { id: alice.id, token: alice.token, name: "Alicia" },
      { email: "bob@example.com" },
    ]);

    const logs = await db.query.documentAuditLogs.findMany({
      where: eq(documentAuditLogs.envelopeId, envelopeId),
      orderBy: asc(documentAuditLogs.createdAt),
    });

    expect(logs.map(({ type }) => type).filter((type) => type.startsWith("RECIPIENT_"))).toEqual([
      DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_CREATED,
      DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_UPDATED,
      DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_CREATED,
    ]);
  });

  // The editor sends a save again when its answer was lost, still without the id a new signer got.
  it("stores a new signer once when their save is sent twice", async () => {
    const document = await seedEditorDocument();
    const [stored] = await findRecipients(document.envelopeId);
    const inputs = [
      toInput(stored),
      { email: "bob@example.com", name: "Bob", role: RecipientRole.SIGNER },
    ];

    expect(await saveRecipients(document, inputs)).toMatchObject({ ok: true });
    expect(await saveRecipients(document, inputs)).toMatchObject({ ok: true });
    expect(await findRecipients(document.envelopeId)).toMatchObject([
      { id: stored.id, token: stored.token },
      { email: "bob@example.com" },
    ]);
  });

  // The editor stops trying when it's told so. A plain error reads as a crash, which may pass.
  it("says when the document isn't there", async () => {
    const document = await seedEditorDocument();

    expect(
      refusalCodeOf(await saveRecipients({ ...document, envelopeId: "envelope_gone" }, [])),
    ).toBe("NOT_FOUND");
  });

  it("refuses a recipient listed twice", async () => {
    const document = await seedEditorDocument();
    const before = await findRecipients(document.envelopeId);
    const fieldsBefore = await findFields(document.envelopeId);

    // The first entry would delete the signature field, and the second store a signer without one.
    const result = await saveRecipients(document, [
      { ...toInput(before[0]), role: RecipientRole.CC },
      toInput(before[0]),
    ]);

    expect(refusalCodeOf(result)).toBe("INVALID_REQUEST");
    expect(await findRecipients(document.envelopeId)).toEqual(before);
    expect(await findFields(document.envelopeId)).toEqual(fieldsBefore);
  });

  describe("signing orders", () => {
    // Each AES or QES signature covers the document as the previous signer left it.
    it("can't be shared on an AES document, in one save or over two", async () => {
      const { addRecipients, findOrders } = await seedWithSignatureLevel(SignatureLevel.AES);

      expect(refusalCodeOf(await addRecipients([1, 1]))).toBe("INVALID_BODY");
      expect(await findOrders()).toEqual([]);

      expect(await addRecipients([1, 2])).toMatchObject({ ok: true });
      expect(refusalCodeOf(await addRecipients([1]))).toBe("INVALID_BODY");
      expect(await findOrders()).toEqual([1, 2]);
    });

    it("can be shared on a simple signature document", async () => {
      const { addRecipients, findOrders } = await seedWithSignatureLevel(SignatureLevel.SES);

      expect(await addRecipients([1, 1])).toMatchObject({ ok: true });
      expect(await findOrders()).toEqual([1, 1]);
    });

    it("continue after the highest one when left out", async () => {
      const { addRecipients, findOrders } = await seedWithSignatureLevel(SignatureLevel.QES);

      expect(await addRecipients([undefined, 3, undefined])).toMatchObject({ ok: true });
      expect(await findOrders()).toEqual([4, 3, 5]);

      expect(await addRecipients([undefined])).toMatchObject({ ok: true });
      expect(await findOrders()).toEqual([4, 3, 5, 6]);
    });
  });

  it("removes a recipient of a draft with their fields, and nobody else", async () => {
    const document = await seedEditorDocument([[signatureAt(5)], [signatureAt(20)]]);
    const [, kept] = await findRecipients(document.envelopeId);

    expect(await saveRecipients(document, [toInput(kept)])).toMatchObject({ ok: true });
    expect((await findRecipients(document.envelopeId)).map(({ id }) => id)).toEqual([kept.id]);

    const left = await findFields(document.envelopeId);

    expect(left.map(({ recipientId }) => recipientId)).toEqual([kept.id]);
  });
});
