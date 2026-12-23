import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { feedbackReceiptSchema } from "@graffiti/shared/feedback/feedback.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { feedback, feedbackFiles } from "../../../db/schema/index";
import { seedNonAdmin } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { addFeedbackFile, deleteOldFeedbackFiles, readFeedbackFile } from "./storage.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const stored = new Map<string, Uint8Array>();

beforeAll(async () => {
  testDb = await createTestDb();

  setStorageProvider({
    uploadFile: async ({ name, body }) => {
      const key = `${crypto.randomUUID()}/${name}`;
      stored.set(key, new Uint8Array(body));

      return { key };
    },
    getFile: async (key) => stored.get(key) ?? null,
    deleteFile: async (key) => {
      stored.delete(key);
    },
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const report = (id: string, message = "The page is slow") => ({
  id,
  kind: "bug",
  message,
  page: {
    title: "Documents",
    path: "/esignature",
  },
  section: null,
  context: {
    consoleErrors: ["TypeError: x is undefined"],
  },
});

const send = async (userId: number | null, input: unknown) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "feedback.send",
    input,
    select: ["id", "url"],
  });

const read = async (userId: number | null, id: string) =>
  await callFateAs(userId, {
    kind: "query",
    name: "adminFeedback",
    args: { id },
    select: ["message", "senderId", "context", "pagePath"],
  });

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe("feedback.send", () => {
  it("lets someone who isn't an admin send feedback that only admins read", async () => {
    const { user } = await seedNonAdmin();
    const { user: admin } = await seedUser();

    expect(await send(user.id, report("aaaaaa"))).toMatchObject({
      ok: true,
      data: { id: "aaaaaa", url: null },
    });
    expect(await read(admin.id, "aaaaaa")).toMatchObject({
      ok: true,
      data: {
        message: "The page is slow",
        senderId: user.id,
        pagePath: "/esignature",
        context: '{"consoleErrors":["TypeError: x is undefined"]}',
      },
    });
    expect(refusalCodeOf(await read(user.id, "aaaaaa"))).toBe("UNAUTHORIZED");
    expect(refusalCodeOf(await read(null, "aaaaaa"))).toBe("UNAUTHORIZED");
  });

  it("gives an admin the address of what they sent, which the form accepts", async () => {
    const { user: admin } = await seedUser();

    const sent = await send(admin.id, report("bbbbbb"));

    expect(sent).toMatchObject({
      ok: true,
      data: { url: "/admin/feedback/bbbbbb" },
    });
    expect(feedbackReceiptSchema.parse(sent.ok && sent.data)).toMatchObject({
      url: "/admin/feedback/bbbbbb",
    });
    expect(feedbackReceiptSchema.safeParse({ id: "bbbbbb", url: "//evil.test" }).success).toBe(
      false,
    );
  });

  it("stores feedback sent again under the same id once", async () => {
    const { user } = await seedNonAdmin();

    await send(user.id, report("cccccc"));
    await send(user.id, report("cccccc"));

    expect(await db.$count(feedback, eq(feedback.senderId, user.id))).toBe(1);
  });

  it("gives feedback another id when someone else's has it, and leaves theirs alone", async () => {
    const { user: first } = await seedNonAdmin();
    const { user: second } = await seedNonAdmin();

    await send(first.id, report("dddddd", "First"));
    await send(second.id, report("dddddd", "Second"));

    const rows = await db.query.feedback.findMany({
      where: eq(feedback.senderId, second.id),
    });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ message: "Second" });
    expect(rows[0]?.id).not.toBe("dddddd");
  });

  it("refuses a signed-out sender and an empty message", async () => {
    const { user } = await seedNonAdmin();

    expect(refusalCodeOf(await send(null, report("eeeeee")))).toBe("UNAUTHORIZED");
    expect(await send(user.id, report("eeeeee", "  "))).toMatchObject({ ok: false });
    expect(await db.$count(feedback, eq(feedback.id, "eeeeee"))).toBe(0);
  });

  it("refuses the 31st in a day", async () => {
    const { user } = await seedNonAdmin();

    for (let index = 0; index < 30; index++) {
      expect(await send(user.id, { ...report("ffffff"), id: undefined })).toMatchObject({
        ok: true,
      });
    }

    expect(refusalCodeOf(await send(user.id, { ...report("ffffff"), id: undefined }))).toBe(
      AppErrorCode.TOO_MANY_REQUESTS,
    );
  });
});

const add = async (senderId: number, change: Partial<Parameters<typeof addFeedbackFile>[0]>) =>
  await addFeedbackFile({
    feedbackId: "gggggg",
    senderId,
    name: "shot.png",
    bytes: PNG,
    isScreenshot: false,
    now: new Date(),
    ...change,
  });

describe("addFeedbackFile", () => {
  it("keeps the type the bytes show, for the sender alone and only just after sending", async () => {
    const { user } = await seedNonAdmin();
    const { user: other } = await seedNonAdmin();
    await send(user.id, report("gggggg"));

    const fileId = await add(user.id, { name: "shot.jpg" });

    expect(await readFeedbackFile("gggggg", fileId)).toMatchObject({
      name: "shot.jpg",
      type: "image/png",
      bytes: PNG,
    });
    expect(await readFeedbackFile("hhhhhh", fileId)).toBeNull();
    await expect(add(other.id, {})).rejects.toMatchObject({ code: AppErrorCode.NOT_FOUND });
    await expect(
      add(user.id, { now: new Date(Date.now() + 31 * 60 * 1000) }),
    ).rejects.toMatchObject({ code: AppErrorCode.INVALID_REQUEST });
  });

  it("keeps the limit when files are sent at once, storing none of the refused ones", async () => {
    const { user } = await seedNonAdmin();
    await send(user.id, report("kkkkkk"));
    const storedBefore = stored.size;

    const results = await Promise.allSettled(
      Array.from(
        { length: 7 },
        async () => await add(user.id, { feedbackId: "kkkkkk", isScreenshot: true }),
      ),
    );

    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(4);
    expect(await db.$count(feedbackFiles, eq(feedbackFiles.feedbackId, "kkkkkk"))).toBe(4);
    expect(stored.size - storedBefore).toBe(4);
  });

  it("refuses a web page named as a text file, and a fifth screenshot", async () => {
    const { user } = await seedNonAdmin();
    await send(user.id, report("jjjjjj"));

    await expect(
      add(user.id, {
        feedbackId: "jjjjjj",
        name: "notes.txt",
        bytes: new TextEncoder().encode("<script>alert(1)</script>"),
      }),
    ).rejects.toMatchObject({ code: AppErrorCode.INVALID_REQUEST });

    for (let index = 0; index < 4; index++) {
      await add(user.id, { feedbackId: "jjjjjj", isScreenshot: true });
    }

    await expect(add(user.id, { feedbackId: "jjjjjj", isScreenshot: true })).rejects.toMatchObject({
      message: "Feedback can have 4 screenshots.",
    });
  });
});

describe("deleteOldFeedbackFiles", () => {
  it("deletes files at 90 days, from storage too, and keeps newer ones and the message", async () => {
    const { user } = await seedNonAdmin();
    const { user: admin } = await seedUser();
    const now = new Date();
    const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

    await send(user.id, report("mmmmmm"));

    const old = await add(user.id, { feedbackId: "mmmmmm" });
    const recent = await add(user.id, { feedbackId: "mmmmmm" });
    const [{ storageKey }] = await db
      .update(feedbackFiles)
      .set({ createdAt: daysAgo(90) })
      .where(eq(feedbackFiles.id, old))
      .returning();

    await db
      .update(feedbackFiles)
      .set({ createdAt: daysAgo(89) })
      .where(eq(feedbackFiles.id, recent));

    expect(await deleteOldFeedbackFiles(now, 50)).toBe(1);
    expect(stored.has(storageKey)).toBe(false);
    expect(await readFeedbackFile("mmmmmm", old)).toBeNull();
    expect(await readFeedbackFile("mmmmmm", recent)).not.toBeNull();
    expect(await read(admin.id, "mmmmmm")).toMatchObject({
      data: { message: "The page is slow" },
    });
    expect(await deleteOldFeedbackFiles(now, 50)).toBe(0);
  });
});
