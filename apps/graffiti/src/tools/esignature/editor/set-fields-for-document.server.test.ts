import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { DocumentVisibility, FieldType, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import {
  fieldNamed,
  findFields,
  newField,
  saveFields,
  seedEditorDocument,
  seedPartlySignedDocument,
  signatureAt,
  toFieldInput,
} from "../testing/editor-document.server";
import type { EditorDocument, FieldInput } from "../testing/editor-document.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const refusedWith = (message: string | RegExp) => ({
  ok: false,
  error: { message: expect.stringMatching(message) },
});

const AT_LEAST_TWO = { validationRule: "Select at least", validationLength: 2 };

const checkbox = (name: string, positionY: number, meta: object = AT_LEAST_TWO) => ({
  type: FieldType.CHECKBOX,
  positionY,
  groupId: "grp_checkbox",
  externalId: name,
  fieldMeta: { type: "checkbox", values: [{ id: 1, checked: false, value: name }], ...meta },
});

const radio = (name: string, positionY: number, groupId?: string) => ({
  type: FieldType.RADIO,
  positionY,
  groupId,
  externalId: name,
  fieldMeta: { type: "radio", values: [{ id: 1, checked: false, value: name }] },
});

const text = (positionY: number, fieldMeta?: object, groupId = "grp_text") => ({
  type: FieldType.TEXT,
  positionY,
  groupId,
  fieldMeta,
});

/** Saves the stored fields after `edit`, and checks a refused save left them as they were. */
const editFields = async (
  document: EditorDocument,
  edit: (fields: Array<FieldInput>) => Array<FieldInput>,
) => {
  const before = await findFields(document.envelopeId);
  const result = await saveFields(document, edit(before.map(toFieldInput)));

  if (!result.ok) {
    expect(await findFields(document.envelopeId)).toEqual(before);
  }

  return result;
};

const addFields = async (document: EditorDocument, added: Array<FieldInput>) =>
  await editFields(document, (fields) => [...fields, ...added]);

describe("envelope.setFields", () => {
  describe("access", () => {
    it("refuses a signed-out caller, an outsider and a member who can't see the document", async () => {
      const document = await seedEditorDocument();
      const { user: outsider, team: outsiderTeam } = await seedUser();
      const member = await seedTeamMember({
        teamId: document.team.id,
        role: TeamMemberRole.MEMBER,
      });

      await db
        .update(envelopes)
        .set({
          visibility: DocumentVisibility.ADMIN,
        })
        .where(eq(envelopes.id, document.envelopeId));

      const before = await findFields(document.envelopeId);

      expect(refusalCodeOf(await saveFields(document, [], null))).toBe("UNAUTHORIZED");
      expect((await saveFields(document, [], outsider.id)).ok).toBe(false);
      expect((await saveFields({ ...document, team: outsiderTeam }, [], outsider.id)).ok).toBe(
        false,
      );
      expect((await saveFields(document, [], member.id)).ok).toBe(false);
      expect(await findFields(document.envelopeId)).toEqual(before);

      const readEnvelope = async (userId: number | null, teamUrl: string) =>
        await callFateAs(userId, {
          kind: "query",
          name: "envelope",
          args: {
            teamUrl,
            id: document.envelopeId,
          },
          select: ["id", "envelopeId", "fields.id"],
        });

      const nothing = { ok: true, data: null };

      expect(await readEnvelope(document.owner.id, document.team.url)).toMatchObject({
        data: { envelopeId: document.envelopeId },
      });
      expect(refusalCodeOf(await readEnvelope(null, document.team.url))).toBe("UNAUTHORIZED");
      expect(await readEnvelope(outsider.id, document.team.url)).toEqual(nothing);
      expect(await readEnvelope(outsider.id, outsiderTeam.url)).toEqual(nothing);
      expect(await readEnvelope(member.id, document.team.url)).toEqual(nothing);
    });
  });

  describe("ids", () => {
    it("takes a new field's id only when it is generated and unused", async () => {
      const document = await seedEditorDocument();
      const other = await seedEditorDocument();
      const [otherField] = await findFields(other.envelopeId);

      const addWithId = async (id: string) =>
        await addFields(document, [{ ...newField(document, signatureAt(40)), id }]);

      expect(refusalCodeOf(await addWithId(otherField.id))).toBe("INVALID_REQUEST");
      expect(refusalCodeOf(await addWithId("field_not-generated"))).toBe("INVALID_BODY");

      const generatedId = generateDatabaseId("field");

      expect(await addWithId(generatedId)).toMatchObject({ ok: true });
      expect((await findFields(document.envelopeId)).map(({ id }) => id)).toContain(generatedId);
      expect(await findFields(other.envelopeId)).toEqual([otherField]);
    });

    it("refuses a field listed twice", async () => {
      const document = await seedEditorDocument([
        [signatureAt(5), checkbox("a", 20), checkbox("b", 35)],
      ]);

      // The first entry keeps the group's rule satisfied, while the second would be the one stored.
      const result = await editFields(document, (fields) => [
        ...fields,
        {
          ...fields.filter(({ externalId }) => externalId === "a")[0],
          ...checkbox("a", 20, {}),
          groupId: null,
        },
      ]);

      expect(result).toMatchObject(refusedWith("listed more than once"));
    });
  });

  describe("groups", () => {
    it.each([FieldType.SIGNATURE, FieldType.DATE, FieldType.INITIALS])(
      "refuses a %s field in a group",
      async (type) => {
        const document = await seedEditorDocument();

        expect(
          await addFields(document, [
            newField(document, { type, positionY: 10, groupId: "grp_x" }),
          ]),
        ).toMatchObject({
          ok: false,
          error: { issues: [{ message: `${type} fields cannot be grouped` }] },
        });
      },
    );

    it("refuses a blank group id", async () => {
      const document = await seedEditorDocument();

      for (const groupId of ["", "   "]) {
        expect(
          (await addFields(document, [newField(document, text(10, undefined, groupId))])).ok,
        ).toBe(false);
      }
    });

    it("refuses a group across recipients or field types", async () => {
      const document = await seedEditorDocument([[signatureAt(5)], [signatureAt(5)]]);

      expect(
        await addFields(document, [newField(document, text(10)), newField(document, text(20), 1)]),
      ).toMatchObject(refusedWith("must belong to the same recipient"));
      expect(
        await addFields(document, [
          newField(document, text(10)),
          newField(document, { type: FieldType.NUMBER, positionY: 20, groupId: "grp_text" }),
        ]),
      ).toMatchObject(refusedWith("must be the same type"));
    });

    it("compares the settings of a group's fields, treating unset ones as equal", async () => {
      const document = await seedEditorDocument();

      expect(
        await addFields(document, [
          newField(document, text(60)),
          newField(document, text(70, { type: "text", fontSize: 10 })),
        ]),
      ).toMatchObject({ ok: true });

      // Not followed by a comma, so no other setting is named with it.
      expect(
        await addFields(document, [newField(document, text(80, { type: "text", required: true }))]),
      ).toMatchObject(refusedWith(/fields in the group: required(?!,)/));
    });

    it("checks a checkbox rule across the whole group", async () => {
      const document = await seedEditorDocument();
      const [a, b] = [checkbox("a", 10), checkbox("b", 25)].map((draft) =>
        newField(document, draft),
      );

      // Each checkbox has one option, so "at least 2" needs both.
      expect(await addFields(document, [a])).toMatchObject(refusedWith("at least 2 options"));
      expect(await addFields(document, [a, b])).toMatchObject({ ok: true });
      expect(
        await editFields(document, (fields) =>
          fields.filter(({ externalId }) => externalId !== "b"),
        ),
      ).toMatchObject(refusedWith("at least 2 options"));
    });

    it("changes a rule only on every field of the group at once, and never a field's type", async () => {
      const document = await seedEditorDocument([
        [signatureAt(5), checkbox("a", 10), checkbox("b", 25)],
      ]);
      const atLeastOne = { required: true, validationRule: "Select at least", validationLength: 1 };

      const changeRule = async (names: Array<string>) =>
        await editFields(document, (fields) =>
          fields.map((field) =>
            field.externalId && names.includes(field.externalId)
              ? { ...field, fieldMeta: checkbox(field.externalId, 0, atLeastOne).fieldMeta }
              : field,
          ),
        );

      expect((await changeRule(["a"])).ok).toBe(false);
      expect(await changeRule(["a", "b"])).toMatchObject({ ok: true });
      expect(fieldNamed(await findFields(document.envelopeId), "b").fieldMeta).toMatchObject(
        atLeastOne,
      );

      expect(
        await editFields(document, (fields) =>
          fields.map((field) =>
            field.externalId === "a"
              ? { ...field, type: FieldType.TEXT, fieldMeta: { type: "text" } }
              : field,
          ),
        ),
      ).toMatchObject(refusedWith("Cannot change the type"));
    });

    it("refuses to put a field into another recipient's group", async () => {
      const document = await seedEditorDocument([
        [signatureAt(5), radio("one", 20)],
        [signatureAt(5), radio("two-a", 35, "grp_two"), radio("two-b", 50, "grp_two")],
      ]);

      // The group would look valid for the second signer, while the stored field stays with the first.
      const result = await editFields(document, (fields) =>
        fields.map((field) =>
          field.externalId === "one"
            ? { ...field, recipientId: document.signers[1].id, groupId: "grp_two" }
            : field,
        ),
      );

      expect(result).toMatchObject(refusedWith("recipient or envelope item"));
      expect(await editFields(document, (fields) => fields)).toMatchObject({ ok: true });
    });
  });

  it("refuses settings that contradict each other or the field's type", async () => {
    const document = await seedEditorDocument();
    const ungroupedText = (fieldMeta: object) => ({
      ...newField(document, text(10, fieldMeta)),
      groupId: undefined,
    });

    expect(
      await addFields(document, [
        ungroupedText({ type: "text", text: "Fixed", required: true, readOnly: true }),
      ]),
    ).toMatchObject(refusedWith("cannot be both read-only and required"));
    expect(
      await addFields(document, [ungroupedText(checkbox("a", 10, {}).fieldMeta)]),
    ).toMatchObject(refusedWith("does not match the field type"));
  });

  describe("on a partly signed document", () => {
    it("accepts the unchanged list the editor autosaves", async () => {
      const document = await seedPartlySignedDocument();
      const before = await findFields(document.envelopeId);

      expect(await editFields(document, (fields) => fields)).toMatchObject({ ok: true });
      expect(await findFields(document.envelopeId)).toEqual(before);
    });

    it("deletes a field of the unsigned recipient, but not of the signed one", async () => {
      const document = await seedPartlySignedDocument();
      const { signedField, unsigned } = document;
      const before = await findFields(document.envelopeId);
      const kept = before.filter(
        ({ id }) => id !== before.find((field) => field.recipientId === unsigned.id)?.id,
      );

      expect(
        await editFields(document, (fields) => fields.filter(({ id }) => id !== signedField.id)),
      ).toMatchObject(refusedWith("Recipient has already interacted with the document"));

      expect(await saveFields(document, kept.map(toFieldInput))).toMatchObject({ ok: true });
      expect(await findFields(document.envelopeId)).toEqual(kept);
    });

    it("refuses to move a signed field to the unsigned recipient", async () => {
      const document = await seedPartlySignedDocument();

      // The stored field stays with the signed recipient, who must be the one still editable.
      const result = await editFields(document, (fields) =>
        fields.map((field) =>
          field.id === document.signedField.id
            ? { ...field, recipientId: document.unsigned.id, positionY: 50 }
            : field,
        ),
      );

      expect(result).toMatchObject(
        refusedWith("Cannot modify a field where the recipient has already interacted"),
      );
    });
  });
});
