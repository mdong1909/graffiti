import { setClefFlash } from "@graffiti/server/ai/clef-flash.ts";
import type { OpenPage } from "@graffiti/server/browser/browser-run.ts";
import { setBrowserBinding } from "@graffiti/server/browser/browser-run.ts";
import { setImagesBinding } from "@graffiti/server/images/images.ts";
import { verifyFileDownloadToken } from "@graffiti/server/storage/file-download-token.ts";
import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { setConfigSource } from "@graffiti/shared/utils/config.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { fileVersions } from "../../../db/schema/index";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { keepFilesInMemory } from "../../server/upload/keep-files-in-memory";
import { addUploadedPdf } from "./add-file.server";
import { writeReadPdfResult } from "./read-pdf-result";
import { findUnreadPdfIds, readUnreadPdf } from "./read-unread-pdf.server";
import { readSample } from "./sample.server";
import { trashFile } from "./trash.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const turnAiOff = () =>
  setClefFlash({ isOn: () => false, run: async () => JSON.stringify({ answers: {} }) });

beforeAll(async () => {
  testDb = await createTestDb();
  setConfigSource(() => ({ ENCRYPTION_SECONDARY_KEY: "test-secondary-key" }));
  keepFilesInMemory();

  setImagesBinding({
    input: (stream) => {
      const transformer = {
        transform: () => transformer,
        output: async () => ({ image: () => stream }),
      };

      return transformer;
    },
  });
});

beforeEach(turnAiOff);

afterAll(async () => {
  turnAiOff();
  setBrowserBinding(undefined);
  await testDb.dispose();
});

const SAMPLE = { text: "A lift contract", pictures: [] };

const PAGE = `<html><body><pre id="read-pdf">${writeReadPdfResult({
  preview: btoa("a picture"),
  sample: JSON.stringify(SAMPLE),
  text: "Lift <maintenance>",
})}</pre></body></html>`;

/** A PDF as an email brings it, with nothing read of it. */
const addEmailedPdf = async () => {
  const { user } = await seedUser();

  const { id } = await addUploadedPdf(user.id, {
    name: "Lift contract.pdf",
    bytes: new TextEncoder().encode(`%PDF-1.7 ${crypto.randomUUID()}`),
    preview: null,
    sample: null,
  });

  return { id, user };
};

const findVersion = async (fileId: string) => {
  const [version] = await db.select().from(fileVersions).where(eq(fileVersions.fileId, fileId));

  return version;
};

const failToOpen: OpenPage = async () => {
  throw new Error("Nothing should be opened");
};

describe("readUnreadPdf", () => {
  it("keeps the picture, sample and words of an emailed PDF, through a link to it alone", async () => {
    const { id } = await addEmailedPdf();
    const { storageKey } = await findVersion(id);
    const opened: Array<string> = [];

    await readUnreadPdf({
      fileId: id,
      openPage: async ({ url }) => {
        opened.push(url);

        return PAGE;
      },
    });

    const token = opened[0]?.split("/read-pdf/")[1] ?? "";
    const version = await findVersion(id);

    expect(opened).toHaveLength(1);
    expect(verifyFileDownloadToken({ token })?.key).toBe(storageKey);
    expect(version.previewKey).not.toBeNull();
    expect(version.text).toBe("Lift <maintenance>");
    expect(await readSample(version.sampleKey ?? "")).toEqual(SAMPLE);
  });

  it("opens nothing for a PDF that was read already, or one in the trash", async () => {
    const read = await addEmailedPdf();
    const trashed = await addEmailedPdf();

    await readUnreadPdf({ fileId: read.id, openPage: async () => PAGE });
    await trashFile(trashed.user.id, trashed.id);

    await readUnreadPdf({ fileId: read.id, openPage: failToOpen });
    await readUnreadPdf({ fileId: trashed.id, openPage: failToOpen });
  });

  it("fails, to be tried again, when the page didn't finish, and keeps nothing", async () => {
    const { id } = await addEmailedPdf();

    await expect(
      readUnreadPdf({ fileId: id, openPage: async () => "<html></html>" }),
    ).rejects.toThrow("couldn't read");
    expect(await findVersion(id)).toMatchObject({ previewKey: null, sampleKey: null, text: null });
  });

  it("runs before the AI is asked, once the file is added", async () => {
    runJobsInProcess();
    setClefFlash({ isOn: () => true, run: async () => JSON.stringify({ answers: {} }) });
    setBrowserBinding({
      quickAction: async () => Response.json({ success: true, result: PAGE }),
    });

    const { id } = await addEmailedPdf();

    expect((await findVersion(id)).text).toBe("Lift <maintenance>");
  });
});

describe("findUnreadPdfIds", () => {
  it("finds the last week's PDFs that weren't read", async () => {
    const unread = await addEmailedPdf();
    const read = await addEmailedPdf();

    await readUnreadPdf({ fileId: read.id, openPage: async () => PAGE });

    const ids = await findUnreadPdfIds(new Date());

    expect(ids).toContain(unread.id);
    expect(ids).not.toContain(read.id);
    expect(await findUnreadPdfIds(new Date(Date.now() + 8 * 24 * 60 * 60 * 1000))).toEqual([]);
  });

  it("leaves out a file whose unread upload was replaced by one that was read", async () => {
    const { id } = await addEmailedPdf();
    const { createdAt } = await findVersion(id);

    await db.insert(fileVersions).values({
      fileId: id,
      kind: FileVersionKind.UPLOADED,
      storageKey: "newer.pdf",
      sampleKey: "newer.json",
      createdAt: new Date(createdAt.getTime() + 1000),
    });

    expect(await findUnreadPdfIds(new Date())).not.toContain(id);
  });
});
