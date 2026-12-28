import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import {
  files,
  fileVersions,
  estateGlobalSettings,
  estateMembers,
  estates,
} from "../../../db/schema/index";
import { seedDraftDocument, seedPendingDocument } from "../../../db/seed/documents";
import { seedFile } from "../../../db/seed/files";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { addUploadedPdf } from "./add-file.server";
import { readFileVersion } from "./read-file.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const PDF = new TextEncoder().encode("%PDF-1.7");

const stored = new Map<string, Uint8Array>();

beforeAll(async () => {
  testDb = await createTestDb();

  setStorageProvider({
    uploadFile: async ({ name, body }) => {
      const key = `${stored.size}/${name}`;

      stored.set(key, new Uint8Array(body));

      return { key };
    },
    getFile: async (key) => stored.get(key) ?? PDF,
    deleteFile: async (key) => {
      stored.delete(key);
    },
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const seedEstate = async () => {
  const { user: owner, team } = await seedUser({ name: "Owner Example" });
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

  return { owner, council, estateId: team.id };
};

const listFiles = async (userId: number | null, select = ["files.id", "files.name"]) =>
  await callFateAs(userId, {
    kind: "query",
    name: "files",
    select,
  });

const change = async (userId: number, name: string, input: object) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: `file.${name}`,
    input,
    select: ["id", "vendor", "categories"],
  });

const findStored = async (id: string) =>
  await db.query.files.findFirst({
    where: eq(files.id, id),
  });

describe("reading files", () => {
  it("shows a council member their estate's files, the last added first, and no other's", async () => {
    const { council, estateId } = await seedEstate();
    const other = await seedEstate();

    await seedFile({ estateId, name: "Older", createdAt: new Date("2026-01-01") });
    await seedFile({ estateId, name: "Newer", createdAt: new Date("2026-06-01") });
    await seedFile({ estateId: other.estateId, name: "Not ours" });

    const result = await listFiles(council.id);

    expect(JSON.stringify(result)).not.toContain("Not ours");
    expect(result).toMatchObject({
      ok: true,
      data: {
        files: {
          items: [{ node: { name: "Newer" } }, { node: { name: "Older" } }],
        },
      },
    });
  });

  it("shows council their estate’s file details even in the trash", async () => {
    const { owner, council, estateId } = await seedEstate();
    const outsider = await seedEstate();
    const { id } = await seedFile({ estateId, name: "Minutes", signedAt: null });
    const open = async (userId: number) =>
      await callFateAs(userId, {
        kind: "query",
        name: "file",
        args: { id },
        select: ["name"],
      });

    expect(await open(council.id)).toMatchObject({ data: { name: "Minutes" } });
    expect(await open(outsider.owner.id)).toMatchObject({ ok: true, data: null });

    await change(owner.id, "trash", { id });
    expect(await open(council.id)).toMatchObject({ data: { name: "Minutes" } });
  });

  it("tells a council member how far each request is, and which waits for them", async () => {
    const { owner, council, estateId } = await seedEstate();

    await seedPendingDocument(owner, estateId, [council], {
      createDocumentOptions: { title: "Roof repairs" },
    });
    await seedPendingDocument(owner, estateId, [seedTestEmail()], {
      createDocumentOptions: { title: "Garden repairs" },
    });
    await seedDraftDocument(owner, estateId, [], {
      createDocumentOptions: { title: "Gate repairs" },
    });

    const fields = ["name", "envelopeStatus", "signedCount", "signerCount", "isYourTurn"];
    const result = await listFiles(
      council.id,
      fields.map((field) => `files.${field}`),
    );

    expect(result).toMatchObject({
      data: {
        files: {
          items: expect.arrayContaining([
            {
              cursor: expect.any(String),
              node: expect.objectContaining({
                name: "Roof repairs",
                envelopeStatus: "PENDING",
                isYourTurn: true,
              }),
            },
            {
              cursor: expect.any(String),
              node: expect.objectContaining({
                name: "Garden repairs",
                signedCount: 0,
                signerCount: 1,
                isYourTurn: false,
              }),
            },
            {
              cursor: expect.any(String),
              node: expect.objectContaining({
                name: "Gate repairs",
                envelopeStatus: "DRAFT",
                isYourTurn: false,
              }),
            },
          ]),
        },
      },
    });
  });

  it("gives the categories without the files, or with them, as asked", async () => {
    const { owner, estateId } = await seedEstate();

    await seedFile({ estateId, name: "Roof plan" });

    const alone = await listFiles(owner.id, ["categories.name"]);
    const both = await listFiles(owner.id, ["categories.name", "files.name"]);

    expect(alone.ok).toBe(true);
    expect(JSON.stringify(alone)).toContain("Cleaning");
    expect(JSON.stringify(alone)).not.toContain("Roof plan");
    expect(both).toMatchObject({
      data: { files: { items: [{ node: { name: "Roof plan" } }] } },
    });
  });

  it("gives days in the estate's time zone", async () => {
    const { owner, estateId } = await seedEstate();
    const team = await db.query.estates.findFirst({ where: eq(estates.id, estateId) });

    await db
      .update(estateGlobalSettings)
      .set({ documentTimezone: "Asia/Singapore" })
      .where(eq(estateGlobalSettings.id, team?.estateGlobalSettingsId ?? ""));
    await seedFile({ estateId, signedAt: new Date("2026-12-09T17:00:00Z") });

    expect(await listFiles(owner.id, ["files.signedOn"])).toMatchObject({
      data: {
        files: {
          items: [{ node: { signedOn: "2026-12-10" } }],
        },
      },
    });
  });

  it("refuses someone signed out, and someone whose membership ended", async () => {
    const { council, estateId } = await seedEstate();
    const { pdfId } = await seedFile({ estateId });

    expect((await readFileVersion(council.id, pdfId))?.bytes).toEqual(PDF);

    await db
      .update(estateMembers)
      .set({ endedAt: new Date() })
      .where(eq(estateMembers.userId, council.id));

    expect(refusalCodeOf(await listFiles(null))).toBe(AppErrorCode.UNAUTHORIZED);
    expect(refusalCodeOf(await listFiles(council.id))).toBe(AppErrorCode.UNAUTHORIZED);
    await expect(readFileVersion(council.id, pdfId)).rejects.toMatchObject({
      code: AppErrorCode.UNAUTHORIZED,
    });
  });

  it("does not open another estate's PDF", async () => {
    const { estateId } = await seedEstate();
    const other = await seedEstate();
    const { pdfId } = await seedFile({ estateId });

    expect(await readFileVersion(other.owner.id, pdfId)).toBeNull();
  });
});

describe("uploading a PDF", () => {
  it("lets a council member add one, kept byte for byte, with nothing said about it", async () => {
    const { council } = await seedEstate();
    // Not a PDF any library could write again the same way.
    const bytes = new TextEncoder().encode("%PDF-1.4 odd \r\n bytes %%EOF trailing");

    const { id } = await addUploadedPdf(council.id, {
      name: "Minutes \u0000 May.PDF",
      bytes,
      preview: null,
      sample: null,
    });

    const result = await listFiles(council.id, [
      "files.id",
      "files.name",
      "files.addedBy",
      "files.signedOn",
      "files.pdfId",
    ]);

    expect(result).toMatchObject({
      data: {
        files: {
          items: [
            {
              node: {
                id,
                name: "Minutes  May",
                addedBy: council.name,
                signedOn: null,
              },
            },
          ],
        },
      },
    });

    const version = await db.query.fileVersions.findFirst({
      where: eq(fileVersions.fileId, id),
    });

    expect((await readFileVersion(council.id, version?.id ?? ""))?.bytes).toEqual(bytes);
  });

  it("refuses someone whose membership ended, and stores nothing", async () => {
    const { council } = await seedEstate();

    await db
      .update(estateMembers)
      .set({ endedAt: new Date() })
      .where(eq(estateMembers.userId, council.id));

    const storedCount = stored.size;

    await expect(
      addUploadedPdf(council.id, { name: "Late.pdf", bytes: PDF, preview: null, sample: null }),
    ).rejects.toMatchObject({
      code: AppErrorCode.UNAUTHORIZED,
    });
    expect(stored.size).toBe(storedCount);
  });
});

describe("the version people see", () => {
  it("is the newest signed one, even when something was uploaded since", async () => {
    const { owner, estateId } = await seedEstate();
    const { id } = await seedFile({ estateId });

    const [, resealed] = await db
      .insert(fileVersions)
      .values([
        {
          fileId: id,
          kind: "UPLOADED",
          storageKey: `${id}-upload`,
          createdAt: new Date("2099-01-02"),
        },
        {
          fileId: id,
          kind: "SIGNED",
          storageKey: `${id}-resealed`,
          contentPageCount: 1,
          createdAt: new Date("2099-01-01"),
        },
      ])
      .returning();

    expect(await listFiles(owner.id, ["files.pdfId"])).toMatchObject({
      data: {
        files: {
          items: [{ node: { pdfId: resealed.id } }],
        },
      },
    });
  });
});

describe("changing a file", () => {
  it("lets a council member correct it, and marks only what they changed as a person's", async () => {
    const { council, estateId } = await seedEstate();
    const { id } = await seedFile({ estateId });

    const result = await change(council.id, "update", {
      id,
      vendor: "Up and Down Example",
    });

    expect(result).toMatchObject({
      ok: true,
      data: { vendor: "Up and Down Example" },
    });
    expect(await findStored(id)).toMatchObject({
      name: "Lift contract",
      vendorSetBy: "PERSON",
      descriptionSetBy: null,
    });
  });

  it("keeps everything when nothing was changed", async () => {
    const { council, estateId } = await seedEstate();
    const { id } = await seedFile({ estateId });

    expect(await change(council.id, "update", { id })).toMatchObject({ ok: true, data: { id } });
  });

  it("uses the vendor there is, however it is typed", async () => {
    const { owner, estateId } = await seedEstate();
    const known = await seedFile({ estateId, vendor: "Up and Down Example" });
    const { id } = await seedFile({ estateId });

    await change(owner.id, "update", { id, vendor: "up and down example" });

    expect((await findStored(id))?.vendorId).toBe(known.vendorId);
  });

  it("moves it to the day it came in, in the estate's time zone, and keeps the upload's own time", async () => {
    const { council, estateId } = await seedEstate();
    const team = await db.query.estates.findFirst({ where: eq(estates.id, estateId) });

    await db
      .update(estateGlobalSettings)
      .set({ documentTimezone: "Pacific/Auckland" })
      .where(eq(estateGlobalSettings.id, team?.estateGlobalSettingsId ?? ""));

    const { id } = await seedFile({ estateId });
    const findVersion = async () =>
      await db.query.fileVersions.findFirst({ where: eq(fileVersions.fileId, id) });
    const before = await findVersion();

    await change(council.id, "update", { id, addedOn: "2026-01-27" });

    expect(await listFiles(council.id, ["files.addedOn"])).toMatchObject({
      data: { files: { items: [{ node: { addedOn: "2026-01-27" } }] } },
    });
    expect(await findVersion()).toEqual(before);
  });

  it.each(["9999-01-01", "2026-02-30", "yesterday"])(
    "refuses %s as the day it came in",
    async (addedOn) => {
      const { council, estateId } = await seedEstate();
      const { id } = await seedFile({ estateId });
      const before = await findStored(id);

      expect(await change(council.id, "update", { id, addedOn })).toMatchObject({ ok: false });
      expect(await findStored(id)).toEqual(before);
    },
  );

  it("refuses another estate's file", async () => {
    const { estateId } = await seedEstate();
    const other = await seedEstate();
    const { id } = await seedFile({ estateId });
    const before = await findStored(id);

    expect(await change(other.owner.id, "update", { id, vendor: "Taken over" })).toMatchObject({
      ok: false,
    });
    expect(await findStored(id)).toEqual(before);
  });
});
