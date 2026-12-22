import { FieldType } from "@graffiti/shared/records/enums.ts";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopeItems } from "../../../../db/schema/index";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import {
  addEnvelopeItem,
  assertAccepted,
  findFields,
  newField,
  saveFields,
  seedEditorDocument,
  sendEditorDocument,
  toFieldInput,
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

const findItems = async (envelopeId: string) =>
  await db.query.envelopeItems.findMany({
    where: eq(envelopeItems.envelopeId, envelopeId),
    orderBy: asc(envelopeItems.order),
    columns: {
      id: true,
      title: true,
      order: true,
    },
  });

const updateItems = async (
  { owner, team, envelopeId }: EditorDocument,
  data: Array<{ envelopeItemId: string; title?: string; order?: number }>,
) =>
  await callFateAs(owner.id, {
    kind: "mutation",
    name: "envelope.updateItems",
    input: {
      teamId: team.id,
      envelopeId,
      data,
    },
    select: ["id"],
  });

describe("envelope.updateItems", () => {
  it("renames but doesn't reorder a sent document's files, even in the same save", async () => {
    const document = await seedEditorDocument();

    await addEnvelopeItem(document.envelopeId, 2);
    assertAccepted(await sendEditorDocument(document));

    const [first, second] = await findItems(document.envelopeId);

    expect(
      refusalCodeOf(
        await updateItems(document, [
          { envelopeItemId: first.id, title: "Renamed", order: second.order },
          { envelopeItemId: second.id, order: first.order },
        ]),
      ),
    ).toBe("INVALID_REQUEST");
    expect(await findItems(document.envelopeId)).toEqual([first, second]);

    expect(
      await updateItems(document, [
        { envelopeItemId: first.id, title: "Renamed", order: first.order },
      ]),
    ).toMatchObject({ ok: true });
    expect(await findItems(document.envelopeId)).toEqual([{ ...first, title: "Renamed" }, second]);
  });

  it("refuses to rename a file of another document", async () => {
    const own = await seedEditorDocument();
    const other = await seedEditorDocument();
    const before = await findItems(other.envelopeId);

    expect(
      refusalCodeOf(
        await updateItems(own, [{ envelopeItemId: other.item.id, title: "Taken over" }]),
      ),
    ).toBe("INVALID_REQUEST");
    expect(await findItems(other.envelopeId)).toEqual(before);
  });
});

const deleteItem = async (userId: number, teamId: number, envelopeId: string, id: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelopeItem.delete",
    input: {
      teamId,
      envelopeId,
      id,
    },
    select: ["id"],
  });

describe("envelopeItem.delete", () => {
  it("refuses a user outside the team", async () => {
    const { team, envelopeId, item } = await seedEditorDocument();
    const { user: outsider, team: outsiderTeam } = await seedUser();

    for (const teamId of [team.id, outsiderTeam.id]) {
      expect((await deleteItem(outsider.id, teamId, envelopeId, item.id)).ok).toBe(false);
    }

    expect(await findItems(envelopeId)).toHaveLength(1);
  });

  it("drops a group rule that the remaining files can't satisfy", async () => {
    const document = await seedEditorDocument();
    const { owner, team, envelopeId, item } = document;
    const secondItem = await addEnvelopeItem(envelopeId, 2);

    assertAccepted(
      await saveFields(document, [
        ...(await findFields(envelopeId)).map(toFieldInput),
        ...[item, secondItem].map(({ id }, index) => ({
          ...newField(document, {
            type: FieldType.CHECKBOX,
            positionY: 20,
            groupId: "grp_files",
            externalId: `file-${index + 1}`,
            fieldMeta: {
              type: "checkbox",
              required: true,
              values: [{ id: 1, checked: false, value: "Option" }],
              validationRule: "Select at least",
              validationLength: 2,
            },
          }),
          envelopeItemId: id,
        })),
      ]),
    );

    expect(await deleteItem(owner.id, team.id, envelopeId, secondItem.id)).toMatchObject({
      ok: true,
    });

    const grouped = (await findFields(envelopeId)).filter(({ groupId }) => groupId !== null);

    expect(grouped.map(({ externalId }) => externalId)).toEqual(["file-1"]);
    expect(grouped[0].fieldMeta).not.toHaveProperty("validationRule");
    expect(grouped[0].fieldMeta).not.toHaveProperty("validationLength");

    // Sending checks every group, so it only works once the group is valid again.
    expect(await sendEditorDocument(document)).toMatchObject({ ok: true });
  });
});
