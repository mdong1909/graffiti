import { PDF } from "@libpdf/core";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { fileVersions } from "../../../db/schema/index";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { keepFilesInMemory } from "../../server/upload/keep-files-in-memory";
import { addUploadedPdf } from "./add-file.server";
import { findUnreadTextIds, readFileText } from "./read-file-texts.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  keepFilesInMemory();
});

afterAll(async () => {
  await testDb.dispose();
});

const addPdf = async (bytes: Uint8Array, text: string | null) => {
  const { user } = await seedUser();
  const { id } = await addUploadedPdf(user.id, {
    name: "Contract",
    bytes,
    preview: null,
    sample: null,
    text: text === null ? null : new File([text], "text"),
  });
  const [version] = await db.select().from(fileVersions).where(eq(fileVersions.fileId, id));

  return version.id;
};

const readText = async (id: string) => {
  const [version] = await db.select().from(fileVersions).where(eq(fileVersions.id, id));

  return version.text;
};

describe("readFileText", () => {
  it("reads every page of an upload whose browser ran out of time, once", async () => {
    const pdf = PDF.create();

    pdf.addPage().drawText("First page");
    pdf.addPage().drawText("Last page");

    const id = await addPdf(await pdf.save(), "First page");

    expect(await findUnreadTextIds()).toContain(id);
    await readFileText(id, new Date());
    expect(await readText(id)).toBe("First page\nLast page");
    expect(await findUnreadTextIds()).not.toContain(id);
  });

  it("keeps what the browser found when the server can't read it, and doesn't try again", async () => {
    const id = await addPdf(new TextEncoder().encode("%PDF-1.7 broken"), "Found before");

    await readFileText(id, new Date());
    expect(await readText(id)).toBe("Found before");
    expect(await findUnreadTextIds()).not.toContain(id);
  });
});
