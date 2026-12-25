import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { feedback, feedbackFiles } from "../../../db/schema/index";
import { seedNonAdmin } from "../../../db/seed/teams";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { FEEDBACK_EMAIL, groupFilesForEmails, run } from "./send-feedback-email.handler.server";
import { addFeedbackFile, deleteOldFeedbackFiles } from "./storage.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const stored = new Map<string, Uint8Array>();

const { emailsTo } = runJobsInProcess();

const findEmails = (words: string) =>
  emailsTo(FEEDBACK_EMAIL).filter(({ text }) => text.includes(words));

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
    select: ["id"],
  });

const findStored = async (id: string) =>
  await db.query.feedback.findFirst({
    where: eq(feedback.id, id),
  });

const findStoredFile = async (fileId: number) =>
  await db.query.feedbackFiles.findFirst({
    where: eq(feedbackFiles.id, fileId),
  });

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe("feedback.send", () => {
  it("keeps what someone who isn't an admin sends, with where they were", async () => {
    const { user } = await seedNonAdmin();

    expect(await send(user.id, report("aaaaaa"))).toMatchObject({
      ok: true,
      data: { id: "aaaaaa" },
    });
    expect(await findStored("aaaaaa")).toMatchObject({
      message: "The page is slow",
      senderId: user.id,
      page: { path: "/esignature" },
      context: { consoleErrors: ["TypeError: x is undefined"] },
    });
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

    const file = await findStoredFile(fileId);

    expect(file).toMatchObject({
      feedbackId: "gggggg",
      name: "shot.jpg",
      type: "image/png",
    });
    expect(stored.get(file?.storageKey ?? "")).toEqual(PNG);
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

const createJobIo = (onWait: () => Promise<void>): JobRunIO => ({
  runTask: async (_key, callback) => await callback(),
  triggerJob: async () => {},
  wait: onWait,
  logger: console,
});

describe("send.feedback.email", () => {
  it("emails feedback without files straight away, with who sent it and what went with it", async () => {
    const { user } = await seedNonAdmin();

    await send(user.id, report("nnnnnn", "The menu is hard to find"));

    const emails = findEmails("The menu is hard to find");

    expect(emails).toHaveLength(1);
    expect(emails[0]).toMatchObject({
      subject: `Bug from ${user.name}`,
      replyTo: user.email,
      attachments: [],
    });
    expect(emails[0]?.text).toContain("TypeError: x is undefined");
  });

  it("waits for its files and attaches them", async () => {
    const { user } = await seedNonAdmin();
    await send(user.id, report("pppppp", "Has a late file"));
    const before = findEmails("Has a late file").length;
    let waits = 0;

    await run({
      payload: {
        feedbackId: "pppppp",
        fileCount: 1,
      },
      io: createJobIo(async () => {
        waits += 1;

        if (waits === 2) {
          await add(user.id, { feedbackId: "pppppp", name: "late\nshot.png" });
        }
      }),
    });

    const emails = findEmails("Has a late file").slice(before);

    expect(waits).toBe(2);
    expect(emails.map(({ attachments }) => attachments)).toEqual([["late shot.png"]]);
  });

  it("still sends the message when a file never arrives, and says so", async () => {
    const { user } = await seedNonAdmin();

    await send(user.id, { ...report("qqqqqq", "Lost its file"), fileCount: 1 });

    const [email] = findEmails("Lost its file");

    expect(email?.text).toContain("1 file didn’t finish uploading");
  });
});

describe("groupFilesForEmails", () => {
  const MIB = 1024 * 1024;

  it("sends one email when there are no files", () => {
    expect(groupFilesForEmails([])).toEqual({ groups: [[]], tooLarge: [] });
  });

  it("splits files over 5 MB in all between emails, and leaves out one no email can hold", () => {
    const first = { size: 2 * MIB };
    const second = { size: 2 * MIB };
    const small = { size: 0.5 * MIB };
    const video = { size: 20 * MIB };

    expect(groupFilesForEmails([first, video, second, small])).toEqual({
      groups: [[first, small], [second]],
      tooLarge: [video],
    });
  });
});

describe("deleteOldFeedbackFiles", () => {
  it("deletes files at 90 days, from storage too, and keeps newer ones and the message", async () => {
    const { user } = await seedNonAdmin();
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
    expect(await findStoredFile(old)).toBeUndefined();
    expect(await findStoredFile(recent)).toBeDefined();
    expect(await findStored("mmmmmm")).toMatchObject({ message: "The page is slow" });
    expect(await deleteOldFeedbackFiles(now, 50)).toBe(0);
  });
});
