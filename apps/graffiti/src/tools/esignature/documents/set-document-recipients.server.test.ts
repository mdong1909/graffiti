import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { ZRecipientAuthOptionsSchema } from "@graffiti/shared/types/document-auth.ts";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { recipients } from "../../../../db/schema/index";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import {
  findFields,
  seedEditorDocument,
  seedPartlySignedDocument,
} from "../testing/editor-document.server";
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
  actionAuth: ZRecipientAuthOptionsSchema.parse(recipient.authOptions).actionAuth,
});

const saveRecipients = async (
  { owner, team, envelopeId }: EditorDocument,
  inputs: Array<ReturnType<typeof toInput>>,
) =>
  await callFateAs(owner.id, {
    kind: "mutation",
    name: "envelope.setRecipients",
    input: {
      teamId: team.id,
      envelopeId,
      envelopeType: "DOCUMENT",
      recipients: inputs,
    },
    select: ["id"],
  });

// Not the whole row: a save resets `sendStatus` of a recipient who has not signed.
const toIdentity = ({ id, token, signingStatus, authOptions }: Recipient) => ({
  id,
  token,
  signingStatus,
  authOptions: ZRecipientAuthOptionsSchema.parse(authOptions),
});

describe("envelope.setRecipients", () => {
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

  describe("on a partly signed document", () => {
    it("accepts the unchanged list the editor autosaves", async () => {
      const document = await seedPartlySignedDocument();
      const before = await findRecipients(document.envelopeId);

      expect(await saveRecipients(document, before.map(toInput))).toMatchObject({ ok: true });
      expect((await findRecipients(document.envelopeId)).map(toIdentity)).toEqual(
        before.map(toIdentity),
      );
    });

    it("refuses to remove the signed recipient", async () => {
      const document = await seedPartlySignedDocument();
      const before = await findRecipients(document.envelopeId);
      const fieldsBefore = await findFields(document.envelopeId);

      const result = await saveRecipients(
        document,
        before.filter(({ id }) => id !== document.signed.id).map(toInput),
      );

      expect(result).toMatchObject({
        ok: false,
        error: {
          message: expect.stringContaining("Recipient has already interacted with the document"),
        },
      });
      expect(await findRecipients(document.envelopeId)).toEqual(before);
      expect(await findFields(document.envelopeId)).toEqual(fieldsBefore);
    });

    it("removes the unsigned recipient", async () => {
      const document = await seedPartlySignedDocument();
      const before = await findRecipients(document.envelopeId);

      expect(
        await saveRecipients(
          document,
          before.filter(({ id }) => id !== document.unsigned.id).map(toInput),
        ),
      ).toMatchObject({ ok: true });
      expect((await findRecipients(document.envelopeId)).map(({ id }) => id)).toEqual([
        document.signed.id,
      ]);
    });
  });
});
