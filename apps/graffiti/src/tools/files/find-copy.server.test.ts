import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import { files } from "../../../db/schema/index";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { POST } from "../../../routes/api/files/upload";
import { callRouteAs } from "../../server/call-route-as";
import { callFateAs } from "../../server/fate/call-fate-as";
import { keepFilesInMemory } from "../../server/upload/keep-files-in-memory";
import { replaceUploadedFile, storeUpload } from "./add-file.server";
import { trashFile } from "./trash.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  keepFilesInMemory();
});

afterAll(async () => {
  await testDb.dispose();
});

const ZAnswerSchema = z.object({
  id: z.string().default(""),
  copyOf: z.unknown().optional(),
});

const ROUTE = "/api/files/upload";

const toBytes = (words: string) => new TextEncoder().encode(`%PDF-1.7 ${words}`);

/** As the browser sends one it didn't make smaller, unless `fields` say it did. */
const upload = async (
  userId: number,
  name: string,
  words: string,
  fields: Record<string, string> = { refuseCopy: "1" },
) => {
  const bytes = toBytes(words);
  const form = new FormData();

  for (const [key, value] of Object.entries({ sha256: hashBytes(bytes), ...fields })) {
    form.append(key, value);
  }

  form.append("file", new File([bytes], name));

  const response = await callRouteAs(userId, { pattern: ROUTE, route: POST }, ROUTE, {
    method: "POST",
    headers: {
      origin: "http://localhost",
    },
    body: form,
  });

  return ZAnswerSchema.parse(await response.json());
};

const askForCopy = async (userId: number, words: string) =>
  await callFateAs(userId, {
    kind: "query",
    name: "fileCopy",
    args: {
      sha256: hashBytes(toBytes(words)),
    },
    select: ["fileId", "name"],
  });

const countFiles = async (estateId: number) => await db.$count(files, eq(files.estateId, estateId));

describe("uploading a file again", () => {
  it("answers with the one there is, whatever it's called now, and adds nothing", async () => {
    const { user, team } = await seedUser();
    const { id } = await upload(user.id, "Lift contract.pdf", "lift");

    expect(await upload(user.id, "Lift contract (1).pdf", "lift")).toMatchObject({
      copyOf: { id, name: "Lift contract" },
    });
    expect(await askForCopy(user.id, "lift")).toMatchObject({
      data: { fileId: id, name: "Lift contract" },
    });
    expect(await countFiles(team.id)).toBe(1);
  });

  it("adds it when copies are allowed", async () => {
    const { user, team } = await seedUser();

    await upload(user.id, "Lift contract.pdf", "lift");
    await upload(user.id, "Lift contract.pdf", "lift", {});

    expect(await countFiles(team.id)).toBe(2);
  });

  it("goes by the file as it was picked, not as the browser made it smaller", async () => {
    const { user } = await seedUser();
    const sha256 = hashBytes(toBytes("a large scan"));

    const { id } = await upload(user.id, "Scan.pdf", "smaller once", { sha256, refuseCopy: "1" });

    expect(
      await upload(user.id, "Scan.pdf", "smaller another way", { sha256, refuseCopy: "1" }),
    ).toMatchObject({
      copyOf: { id, name: "Scan" },
    });
  });

  it("tells one with the same name and other contents apart", async () => {
    const { user, team } = await seedUser();

    await upload(user.id, "Minutes.pdf", "May");
    await upload(user.id, "Minutes.pdf", "June");

    expect(await countFiles(team.id)).toBe(2);
  });

  it("says nothing of another estate's file", async () => {
    const { user } = await seedUser();
    const { user: stranger, team } = await seedUser();

    await upload(user.id, "Secret.pdf", "secret");

    expect(await askForCopy(stranger.id, "secret")).toMatchObject({ data: null });
    await upload(stranger.id, "Mine.pdf", "secret");
    expect(await countFiles(team.id)).toBe(1);
  });

  it("leaves out one in the trash, and what a file was before it was replaced", async () => {
    const { user } = await seedUser();
    const trashed = await upload(user.id, "Old.pdf", "old");
    const replaced = await upload(user.id, "Draft.pdf", "first draft");

    await trashFile(user.id, trashed.id);

    const newer = await storeUpload({
      name: "Draft.pdf",
      bytes: toBytes("second draft"),
      preview: null,
      sample: null,
    });

    await db.transaction(async (tx) => {
      await replaceUploadedFile(tx, { fileId: replaced.id, upload: newer, userId: user.id });
    });

    expect(await askForCopy(user.id, "old")).toMatchObject({ data: null });
    expect(await askForCopy(user.id, "first draft")).toMatchObject({ data: null });
    expect(await askForCopy(user.id, "second draft")).toMatchObject({
      data: { fileId: replaced.id },
    });
  });
});
