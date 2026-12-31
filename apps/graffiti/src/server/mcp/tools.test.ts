import { setEmailSender } from "@graffiti/email/mailer";
import { setBrowserBinding } from "@graffiti/server/browser/browser-run.ts";
import { setImagesBinding } from "@graffiti/server/images/images.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { setConfigSource } from "@graffiti/shared/utils/config.ts";
import { PDF } from "@libpdf/core";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import {
  aiReads,
  envelopeItems,
  files,
  fileVersions,
  issueFiles,
  issues,
  tenders,
  users,
} from "../../../db/schema/index";
import { seedPendingDocument } from "../../../db/seed/documents";
import { seedTeam, seedTeamMember } from "../../../db/seed/teams";
import { createTestDb } from "../../../db/testing/test-db";
import { GET } from "../../../routes/api/ai-files/[token]";
import { addUploadedPdf } from "../../tools/files/add-file.server";
import { readFileText } from "../../tools/files/read-file-texts.server";
import { writeResult } from "../../tools/files/read-pdf-result";
import { trashFile } from "../../tools/files/trash.server";
import { createIssue } from "../../tools/issues/change-issue.server";
import { commentOnIssue, deleteComment, editComment } from "../../tools/issues/comments.server";
import { submitBid } from "../../tools/tenders/bids.server";
import { askGraffiti, connectAiApp } from "../ai-access/connect-ai-app";
import type { TestAiApp } from "../ai-access/connect-ai-app";
import { openFileLink } from "../ai-access/file-link";
import { setAiAccess } from "../ai-access/set-ai-access";
import { callRouteAs } from "../call-route-as";
import { recordEvent } from "../events/record-event";
import { callFateAs } from "../fate/call-fate-as";
import { keepFilesInMemory } from "../upload/keep-files-in-memory";
import { writePages } from "./tools/read-file";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const bidTokens = new Map<string, string>();

beforeAll(async () => {
  testDb = await createTestDb();

  setConfigSource(() => ({
    ENCRYPTION_KEY: "test-key",
    ENCRYPTION_SECONDARY_KEY: "test-secondary-key",
    VITE_DOCUMENT_SIZE_UPLOAD_LIMIT: 1,
  }));
  keepFilesInMemory();
  setEmailSender(async ({ to: [{ email }], html }) => {
    bidTokens.set(email, /\/bid\/([\w-]+)/.exec(html)?.[1] ?? "");

    return { ok: true };
  });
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

afterAll(async () => {
  setBrowserBinding(undefined);
  await testDb.dispose();
});

/** An estate with AI access on, and a council member whose AI app is connected. */
const connect = async () => {
  const { owner, team } = await seedTeam();
  const council = await seedTeamMember({
    estateId: team.id,
    name: "Casey Example",
    role: EstateMemberRole.COUNCIL,
  });

  await setAiAccess(owner.id, true);

  return { owner, council, estateId: team.id, app: await connectAiApp(council.email) };
};

const ZAnswer = z.object({
  result: z.object({
    isError: z.boolean().optional(),
    content: z.array(
      z.object({ type: z.string(), text: z.string().default(""), data: z.string().optional() }),
    ),
  }),
});

const callTool = async (
  { accessToken }: TestAiApp,
  name: string,
  input: Record<string, string | number | boolean | null> = {},
) => {
  const answer = await askGraffiti({ authorization: `Bearer ${accessToken}` }, "tools/call", {
    name,
    arguments: input,
  });
  const body = await answer.text();
  const { result } = ZAnswer.parse(JSON.parse(/^data: (.*)$/m.exec(body)?.[1] ?? body));

  return { ...result, text: result.content.map(({ text }) => text).join("\n") };
};

const drawPdf = async (pages: ReadonlyArray<string>) => {
  const pdf = PDF.create();

  for (const text of pages) {
    const page = pdf.addPage();

    if (text !== "") {
      page.drawText(text);
    }
  }

  return await pdf.save();
};

const addPdf = async (userId: number, name: string, pages: ReadonlyArray<string>) =>
  await addUploadedPdf(userId, {
    name,
    bytes: await drawPdf(pages),
    preview: null,
    sample: null,
  });

describe("read_file", () => {
  it("gives the text with page numbers, and says which page has none", async () => {
    const { owner, app } = await connect();
    const { id } = await addPdf(owner.id, "Lift contract", [
      "It excludes damage by vandals.",
      "",
      "The fee is $900 a month.",
    ]);
    const { text } = await callTool(app, "read_file", { file_id: id });

    expect(text).toContain("[page 1 of 3]\nIt excludes damage by vandals.");
    expect(text).toContain("[page 2 of 3]\n(No text on this page.");
    expect(text).toContain("[page 3 of 3]\nThe fee is $900 a month.");
    expect(text).toContain(`/files?file=${id}`);
  });

  it("starts at the page that search named, and stops where it's told", async () => {
    const { owner, app } = await connect();
    const { id } = await addPdf(owner.id, "Lift contract", [
      "",
      "The fee is $900 a month.",
      "Either side may give notice of termination.",
      "Notice goes to the office.",
    ]);
    const [version] = await db.select().from(fileVersions).where(eq(fileVersions.fileId, id));

    await readFileText(version.id, new Date());

    const found = await callTool(app, "search", { query: "termination notice" });

    expect(found.text).toContain("best pages: 3\n");
    expect((await callTool(app, "search", { query: "notice" })).text).toContain(
      "best pages: 3, 4\n",
    );

    const link = /\S+\/files\?file=\w+/.exec(found.text)?.[0] ?? "";
    const { text } = await callTool(app, "read_file", { file_id: link, from_page: 3, to_page: 3 });

    expect(text).toContain("[page 3 of 4]\nEither side may give notice");
    expect(text).not.toContain("[page 4 of 4]");
    expect(text).toContain("from_page 4");
  });

  it("says that a file missing from storage can't be read, and not to ask again", async () => {
    const { owner, app } = await connect();
    const { id } = await addPdf(owner.id, "Lift contract", ["It excludes damage."]);

    await db.update(fileVersions).set({ storageKey: "gone" }).where(eq(fileVersions.fileId, id));

    const { text, isError } = await callTool(app, "read_file", { file_id: id });

    expect(isError).toBeFalsy();
    expect(text).toContain("Lift contract (PDF)");
    expect(text).toContain("Asking again won't help");
  });

  it("hands over a scan as pictures, and as a link when there are none", async () => {
    const { owner, app } = await connect();
    const { id } = await addPdf(owner.id, "Old scan", ["", ""]);
    const withoutBrowser = await callTool(app, "read_file", { file_id: id });

    expect(withoutBrowser.text).toContain("This is a scan");
    expect(withoutBrowser.text).toContain("/api/ai-files/");

    let opened = "";

    setBrowserBinding({
      quickAction: async (_, { url }) => {
        opened = url;

        const drawn = {
          pageCount: 2,
          pages: [
            { number: 1, picture: "cGljdHVyZQ==" },
            { number: 2, picture: null },
          ],
        };

        return Response.json({ result: `<pre id="drawn-pages">${writeResult(drawn)}</pre>` });
      },
    });

    const { content, text } = await callTool(app, "read_file", { file_id: id });

    setBrowserBinding(undefined);
    expect(opened).toMatch(/\/draw-pdf\/\w+\?from=1$/);
    expect(content.filter(({ type }) => type === "image")).toEqual([
      { type: "image", text: "", data: "cGljdHVyZQ==" },
    ]);
    expect(text).toContain("[page 2 of 2] This page is blank, or couldn't be drawn.");
  });

  it("finds nothing in the trash or in another estate", async () => {
    const { owner, app } = await connect();
    const { owner: stranger } = await connect();
    const theirs = await addPdf(stranger.id, "Their contract", ["Private to another estate"]);
    const deleted = await addPdf(owner.id, "Deleted contract", ["Thrown away last week"]);

    await trashFile(owner.id, deleted.id);

    for (const id of [theirs.id, deleted.id]) {
      expect((await callTool(app, "read_file", { file_id: id })).text).toBe(
        "There is no file with that id.",
      );
    }

    expect((await callTool(app, "list_files")).text).toBe("Nothing matches.");
  });

  it("opens a bid only once its tender has closed", async () => {
    const { owner, app, estateId } = await connect();
    const email = `vendor-${crypto.randomUUID()}@example.com`;

    await callFateAs(owner.id, {
      kind: "mutation",
      name: "tender.create",
      input: {
        title: "Cleaning",
        description: "",
        closesAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        vendors: [{ name: "Up Example", email }],
      },
      select: ["id"],
    });
    await submitBid(bidTokens.get(email) ?? "", {
      name: "price.pdf",
      bytes: await drawPdf(["Our price is $4,321 a month."]),
      uen: "201912345K",
    });

    const [{ id }] = await db
      .select({ id: files.id })
      .from(files)
      .where(eq(files.estateId, estateId));
    const sealed = await callTool(app, "read_file", { file_id: id });

    expect(sealed.text).toContain("This bid is sealed");
    expect(sealed.text).not.toContain("4,321");
    expect(sealed.text).not.toContain("/api/ai-files/");

    // A trigger stops anyone from moving a deadline.
    await db.execute(sql`ALTER TABLE "Tender" DISABLE TRIGGER "Tender_refuse_change"`);
    await db
      .update(tenders)
      .set({ closesAt: new Date(Date.now() - 1000) })
      .where(eq(tenders.estateId, estateId));
    await db.execute(sql`ALTER TABLE "Tender" ENABLE TRIGGER "Tender_refuse_change"`);

    expect((await callTool(app, "read_file", { file_id: id })).text).toContain("$4,321 a month");
  });

  it("gives a link that stops with the connection", async () => {
    const { owner, app } = await connect();
    const { id } = await addPdf(owner.id, "Old scan", [""]);
    const { text } = await callTool(app, "read_file", { file_id: id });
    const token = /\/api\/ai-files\/(\w+)/.exec(text)?.[1] ?? "";

    expect(await openFileLink(token, new Date())).toMatchObject({ name: "Old scan" });
    expect(await openFileLink(`${token}0`, new Date())).toBe(null);

    await setAiAccess(owner.id, false);
    expect(await openFileLink(token, new Date())).toBe(null);
  });

  it("stops opening a link that is used over and over, from any address", async () => {
    const { owner, app } = await connect();
    const { id } = await addPdf(owner.id, "Old scan", [""]);
    const { text } = await callTool(app, "read_file", { file_id: id });
    const path = /\/api\/ai-files\/\w+/.exec(text)?.[0] ?? "";
    const open = async () =>
      (await callRouteAs(null, { pattern: "/api/ai-files/:token", route: GET }, path)).status;

    expect(await open()).toBe(200);

    const statuses = [];

    // Two windows' worth, in case one ends while the test runs.
    for (let opened = 0; opened < 121; opened += 1) {
      statuses.push(await open());
    }

    expect(statuses).toContain(429);
  });
});

describe("writePages", () => {
  it("stops before a page that doesn't fit, and says where to go on", () => {
    const text = writePages(["a".repeat(30_000), "b".repeat(30_000), "c".repeat(30)], 1);

    expect(text).toContain("[page 1 of 3]");
    expect(text).not.toContain("[page 2 of 3]");
    expect(text).toContain("from_page 2");
  });
});

describe("the issue tools", () => {
  it("read what people say now, never a deleted comment or an email address", async () => {
    const { owner, council, app, estateId } = await connect();

    // Someone who never gave a name goes by their email in the app.
    await db.update(users).set({ name: "" }).where(eq(users.id, owner.id));
    await createIssue(owner.id, { title: "Leaking pump", description: "In the basement" });

    const [issue] = await db.select().from(issues).where(eq(issues.estateId, estateId));

    for (const text of ["Gasket ordered", "Wrong thread", "Plumber came"]) {
      await commentOnIssue(owner.id, { id: issue.id, text, fileIds: [] });
    }

    const comments = await db.query.issueComments.findMany({
      orderBy: (comment, { asc }) => asc(comment.createdAt),
    });
    const own = comments.filter(({ issueId }) => issueId === issue.id);

    await editComment(owner.id, { commentId: own[0].id, text: "Seal ordered" });
    await deleteComment(owner.id, own[1].id);

    const answers = [
      await callTool(app, "read_issue", { number: issue.number }),
      await callTool(app, "list_issues"),
      await callTool(app, "recent_updates"),
      await callTool(app, "search", { query: "plumber" }),
    ];

    expect(answers[0].text).toContain("Seal ordered");
    expect(answers[3].text).toContain("omeone, ");
    expect(answers[3].text).toContain("Plumber came");

    for (const { text, isError } of answers) {
      expect(isError).toBeFalsy();
      expect(text).not.toContain(owner.email);
      expect(text).not.toContain(council.email);
      expect(text).not.toMatch(/Wrong thread|Gasket/);
    }

    expect((await callTool(app, "search", { query: "gasket" })).text).toContain("Nothing matches");
  });

  it("give each issue's owner and description with the recent updates", async () => {
    const { owner, app } = await connect();

    await createIssue(owner.id, { title: "Leaking pump", description: "In the basement" });

    const { text } = await callTool(app, "recent_updates");

    expect(text).toContain("description: In the basement");
    expect(text).toContain("owner: ");
    expect(text).not.toContain(owner.email);
  });

  it("leave out the email of a signer who was replaced", async () => {
    const { owner, app, estateId } = await connect();
    const contract = await seedPendingDocument(owner, estateId, ["old.signer@example.com"]);
    const [item] = await db
      .select()
      .from(envelopeItems)
      .where(eq(envelopeItems.envelopeId, contract.id));

    await createIssue(owner.id, { title: "Sign the contract", description: "" });

    const [issue] = await db.select().from(issues).where(eq(issues.estateId, estateId));

    await db.insert(issueFiles).values({
      issueId: issue.id,
      fileId: item.fileId,
      createdAt: new Date(),
    });
    await db.transaction(
      async (tx) =>
        await recordEvent(tx, {
          kind: "esignature.signerReplaced",
          estateId,
          actor: { userId: owner.id },
          thingId: contract.id,
          data: {
            title: "Contract",
            from: "old.signer@example.com",
            to: "new.signer@example.com",
          },
        }),
    );

    for (const { text } of [
      await callTool(app, "list_issues"),
      await callTool(app, "read_issue", { number: issue.number }),
    ]) {
      expect(text).toContain("someone");
      expect(text).not.toContain("signer@example.com");
    }

    expect((await callTool(app, "recent_updates")).text).not.toContain("signer@example.com");
  });

  it("find nothing of another estate", async () => {
    const { app } = await connect();
    const { owner: stranger } = await connect();

    await createIssue(stranger.id, { title: "Their secret", description: "" });

    expect((await callTool(app, "read_issue", { number: 1 })).text).toBe("There is no issue 1.");
    expect((await callTool(app, "search", { query: "secret" })).text).toContain("Nothing matches");
    expect((await callTool(app, "recent_updates")).text).not.toContain("secret");
  });
});

describe("the record of what was opened", () => {
  it("keeps which file was read, and not what was asked", async () => {
    const { owner, council, app } = await connect();
    const { id } = await addPdf(owner.id, "Lift contract", ["It excludes damage by vandals."]);

    await callTool(app, "search", { query: "confidential question" });
    await callTool(app, "read_file", { file_id: id });

    const reads = await db
      .select()
      .from(aiReads)
      .where(eq(aiReads.userId, council.id))
      .orderBy(aiReads.createdAt, aiReads.id);

    expect(reads.map(({ tool, thingId }) => ({ tool, thingId }))).toEqual([
      { tool: "search", thingId: null },
      { tool: "read_file", thingId: id },
    ]);
    expect(JSON.stringify(reads)).not.toContain("confidential");
  });
});
