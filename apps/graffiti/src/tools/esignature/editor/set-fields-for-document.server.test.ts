import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { FieldType, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { fields } from "../../../../db/schema/index";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import {
  findFields,
  newField,
  saveFields,
  seedEditorDocument,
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

const checkbox = (positionY: number, meta: object = {}) => ({
  type: FieldType.CHECKBOX,
  positionY,
  fieldMeta: { type: "checkbox", values: [{ id: 1, value: "Agree" }], ...meta },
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

/** Postgres gives a row a new version each time it is written, the same values included. */
const findRowVersions = async (envelopeId: string) => {
  const rows = await db
    .select({
      id: fields.id,
      version: sql<string>`${fields}.xmin::text`,
    })
    .from(fields)
    .where(eq(fields.envelopeId, envelopeId));

  return new Map(rows.map(({ id, version }) => [id, version]));
};

describe("envelope.setFields", () => {
  describe("access", () => {
    it("refuses signed-out callers and outsiders and lets council edit", async () => {
      const document = await seedEditorDocument();
      const { user: outsider, team: outsiderTeam } = await seedUser();
      const council = await seedTeamMember({
        estateId: document.team.id,
        role: EstateMemberRole.COUNCIL,
      });

      const before = await findFields(document.envelopeId);

      expect(refusalCodeOf(await saveFields(document, [], null))).toBe("UNAUTHORIZED");
      expect((await saveFields(document, [], outsider.id)).ok).toBe(false);
      expect((await saveFields({ ...document, team: outsiderTeam }, [], outsider.id)).ok).toBe(
        false,
      );
      expect(await findFields(document.envelopeId)).toEqual(before);
      expect((await saveFields(document, [], council.id)).ok).toBe(true);
      expect(await findFields(document.envelopeId)).toEqual([]);

      const readEnvelope = async (userId: number | null) =>
        await callFateAs(userId, {
          kind: "query",
          name: "envelope",
          args: {
            id: document.envelopeId,
          },
          select: ["id", "envelopeId", "fields.id"],
        });

      const nothing = { ok: true, data: null };

      expect(await readEnvelope(document.owner.id)).toMatchObject({
        data: { envelopeId: document.envelopeId },
      });
      expect(refusalCodeOf(await readEnvelope(null))).toBe("UNAUTHORIZED");
      expect(await readEnvelope(outsider.id)).toEqual(nothing);
      expect(await readEnvelope(council.id)).toMatchObject({
        data: { envelopeId: document.envelopeId },
      });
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

    // The editor sends a save again when its answer was lost, not knowing that it landed.
    it("stores a new field once when its save is sent twice", async () => {
      const document = await seedEditorDocument();
      const before = await findFields(document.envelopeId);
      const added = {
        ...newField(document, signatureAt(40)),
        id: generateDatabaseId("field"),
      };
      const inputs = [...before.map(toFieldInput), added];

      expect(await saveFields(document, inputs)).toMatchObject({ ok: true });
      expect(await saveFields(document, inputs)).toMatchObject({ ok: true });

      const stored = (await findFields(document.envelopeId)).map(({ id }) => id);

      expect(stored).toHaveLength(inputs.length);
      expect(new Set(stored)).toEqual(new Set(inputs.map(({ id }) => id)));
    });

    // The editor's undo puts a removed field back as it was.
    it("takes a removed field back under the id it had", async () => {
      const document = await seedEditorDocument();
      const [removed] = await findFields(document.envelopeId);

      await editFields(document, (fields) => fields.filter(({ id }) => id !== removed.id));
      expect((await findFields(document.envelopeId)).map(({ id }) => id)).not.toContain(removed.id);

      expect(await addFields(document, [toFieldInput(removed)])).toMatchObject({ ok: true });
      expect(await findFields(document.envelopeId)).toContainEqual(removed);
    });

    it("refuses a field listed twice", async () => {
      const document = await seedEditorDocument();

      const result = await editFields(document, (fields) => [...fields, fields[0]]);

      expect(result).toMatchObject(refusedWith("listed more than once"));
    });
  });

  it("writes only the fields that were moved, resized or given other settings", async () => {
    const document = await seedEditorDocument([
      [signatureAt(5), signatureAt(12.345678), checkbox(20), checkbox(30), signatureAt(40)],
    ]);
    const before = await findFields(document.envelopeId);
    const at = (positionY: number) =>
      assertFound(
        before.find((field) => Number(field.positionY) === positionY),
        `field at ${positionY}`,
      ).id;
    const changes = new Map<string, Partial<FieldInput>>([
      [at(5), { positionX: 50 }],
      [at(20), { fieldMeta: { type: "checkbox", values: [{ id: 1, value: "Accept" }] } }],
      [at(40), { width: 30 }],
    ]);
    const versions = await findRowVersions(document.envelopeId);

    expect(
      await editFields(document, (fields) =>
        fields.map((field) => ({ ...field, ...changes.get(field.id ?? "") })),
      ),
    ).toMatchObject({ ok: true });

    const after = await findRowVersions(document.envelopeId);
    const written = before.flatMap(({ id }) => (after.get(id) === versions.get(id) ? [] : [id]));
    const stored = new Map(
      (await findFields(document.envelopeId)).map((field) => [field.id, toFieldInput(field)]),
    );

    expect(new Set(written)).toEqual(new Set(changes.keys()));
    expect(stored.get(at(5))).toMatchObject({ positionX: 50 });
    expect(stored.get(at(20))).toMatchObject({ fieldMeta: { values: [{ value: "Accept" }] } });
    expect(stored.get(at(40))).toMatchObject({ width: 30 });
  });

  it("refuses a checkbox rule for more options than the field has", async () => {
    const document = await seedEditorDocument();
    const atLeastTwo = { validationRule: "Select at least", validationLength: 2 };

    expect(await addFields(document, [newField(document, checkbox(10, atLeastTwo))])).toMatchObject(
      refusedWith("at least 2 options"),
    );
  });

  it("stores the mark of a checkbox, and refuses one it can't draw", async () => {
    const document = await seedEditorDocument();

    expect(
      await addFields(document, [newField(document, checkbox(10, { mark: "x" }))]),
    ).toMatchObject({ ok: true });
    expect(
      (await findFields(document.envelopeId)).map(({ fieldMeta }) => fieldMeta),
    ).toContainEqual(expect.objectContaining({ type: "checkbox", mark: "x" }));
    expect(
      (await addFields(document, [newField(document, checkbox(20, { mark: "star" }))])).ok,
    ).toBe(false);
  });

  it("refuses settings of another field type", async () => {
    const document = await seedEditorDocument();

    expect(
      await addFields(document, [newField(document, { ...checkbox(10), type: FieldType.TEXT })]),
    ).toMatchObject(refusedWith("does not match the field type"));
  });
});
