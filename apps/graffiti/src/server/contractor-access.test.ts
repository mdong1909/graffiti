import { setTimeout } from "node:timers/promises";

import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { nanoid } from "@graffiti/shared/id.ts";
import {
  EstateMemberRole,
  FileCategoryStatus,
  FiledValueSetBy,
} from "@graffiti/shared/records/enums.ts";
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../db/client";
import {
  categories,
  envelopeItems,
  envelopes,
  estateMemberInvites,
  estateMembers,
  events,
  feedPostEvents,
  fileCategories,
  files,
  fileVersions,
  issueCategories,
  issueComments,
  issueFiles,
  issues,
  notifications,
  tenderBids,
  tenderInvites,
  tenders,
  users,
} from "../../db/schema/index";
import { seedDraftDocument, seedPendingDocument } from "../../db/seed/documents";
import { seedFile } from "../../db/seed/files";
import { seedInvite, seedTeamMember } from "../../db/seed/teams";
import { seedUser } from "../../db/seed/users";
import { assertFound } from "../../db/seed/utils";
import { createTestDb } from "../../db/testing/test-db";
import { GET as getCertificate } from "../../routes/api/files/envelope/[envelopeId]/certificate.pdf";
import { GET as viewItem } from "../../routes/api/files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]";
import { GET as downloadItem } from "../../routes/api/files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/download";
import { POST as replacePdf } from "../../routes/api/files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/replace-pdf";
import { POST as createEnvelope } from "../../routes/api/files/envelope/create";
import { GET as openPdf } from "../../routes/api/files/pdf/[id]";
import { GET as openPreview } from "../../routes/api/files/preview/[id]";
import { POST as upload } from "../../routes/api/files/upload";
import { POST as transcribe } from "../../routes/api/issues/transcribe";
import { GET as openBid } from "../../routes/api/tenders/bids/[id]";
import { POST as setLogo } from "../../routes/api/vendors/logo";
import { findSigner } from "../tools/esignature/signing/signer-account.server";
import { createVendor } from "../tools/vendors/change-vendor.server";
import { mergeVendors } from "../tools/vendors/merge-vendors.server";
import { callRouteAs } from "./call-route-as";
import { recordEvent } from "./events/record-event";
import { AREA_MUTATIONS, AREA_TYPES } from "./fate/areas";
import { callFateAs, refusalCodeOf } from "./fate/call-fate-as";
import { createFateContext } from "./fate/context";
import { enforcePolicy, MUTATION_POLICY, TYPE_POLICY } from "./fate/policy";
import type { PolicyRule } from "./fate/policy";
import { runJobsInProcess } from "./jobs/run-jobs-in-process";
import { landOnPageAs, openPageAs } from "./open-page-as";
import { getActiveMembership, getTeamSession } from "./team/get-active-team";

/** In the name of everything a contractor must never read. */
const SECRET = "Secret";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });

  setStorageProvider({
    uploadFile: async () => ({ key: `stored-${crypto.randomUUID()}` }),
    getFile: async () => new TextEncoder().encode("%PDF-stored"),
    deleteFile: async () => {},
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const seedVendor = async (adminId: number, name: string) =>
  await createVendor(adminId, { name, uen: null, categoryIds: [], contacts: [] });

const seedEstate = async () => {
  const { user: admin, team } = await seedUser({ name: "Admin Example" });
  const estateId = team.id;
  const [vendorId, rivalId] = [
    await seedVendor(admin.id, "Example Consultants"),
    await seedVendor(admin.id, `${SECRET} Rival`),
  ];
  const contract = async (name: string, forVendorId: string) =>
    await seedTeamMember({
      estateId,
      name,
      role: EstateMemberRole.CONTRACTOR,
      vendorId: forVendorId,
    });

  return {
    admin,
    estateId,
    vendorId,
    rivalId,
    council: await seedTeamMember({
      estateId,
      name: "Council Example",
      role: EstateMemberRole.COUNCIL,
    }),
    contractor: await contract("Casey Example", vendorId),
    colleague: await contract("Robin Example", vendorId),
    rival: await contract("Rival Example", rivalId),
  };
};

type Estate = Awaited<ReturnType<typeof seedEstate>>;

const mutate = async (userId: number, name: string, input: unknown, select = ["id"]) =>
  await callFateAs(userId, { kind: "mutation", name, input, select });

const ZId = z.object({ id: z.string() });

const openIssue = async (userId: number, title: string) => {
  const result = await mutate(userId, "issue.create", { title });

  return ZId.parse(result.ok ? result.data : result.error).id;
};

const comment = async (userId: number, id: string, text: string, fileIds: Array<string> = []) =>
  await mutate(userId, "issue.comment", { id, text, fileIds });

const share = async (issueId: string, vendorId: string, userId: number) => {
  expect(await mutate(userId, "issue.share", { id: issueId, vendorId })).toMatchObject({
    ok: true,
  });
};

const stopSharing = async (issueId: string, vendorId: string, userId: number) =>
  await mutate(userId, "issue.stopSharing", { id: issueId, vendorId });

/** The numbers of the issues that say this one's. */
const findMentionsOf = async (userId: number, id: string) =>
  z
    .object({ activity: z.object({ mentionedIn: z.array(z.object({ number: z.number() })) }) })
    .parse(await readIssue(userId, id))
    .activity.mentionedIn.map(({ number }) => number);

const ZBell = z.object({
  rows: z.array(z.object({ sentence: z.string(), actorName: z.string().nullable() })),
});

const readBell = async (userId: number) => {
  const result = await callFateAs(userId, {
    kind: "query",
    name: "notifications",
    select: ["rows"],
  });

  return ZBell.parse(result.ok ? result.data : result.error).rows;
};

const isTold = async (userId: number, words: string) =>
  (await readBell(userId)).some(({ sentence }) => sentence.includes(words));

const ISSUE_FIELDS = [
  "id",
  "title",
  "status",
  "ownerName",
  "updatedAt",
  "isUnread",
  "quietDays",
  "vendors",
  "followers",
  "news",
  "activity",
];

const readIssue = async (userId: number, id: string, select = ISSUE_FIELDS) => {
  const result = await callFateAs(userId, { kind: "query", name: "issue", args: { id }, select });

  return result.ok ? result.data : null;
};

const ZPage = z.object({
  items: z.array(z.object({ node: ZId })),
});

const listIssues = async (userId: number) => {
  const result = await callFateAs(userId, { kind: "query", name: "issues", select: ["issues.id"] });

  return z
    .object({ issues: ZPage })
    .parse(result.ok ? result.data : result.error)
    .issues.items.map(({ node }) => node.id);
};

const listFiles = async (userId: number) => {
  const result = await callFateAs(userId, { kind: "query", name: "files", select: ["files.id"] });

  return z
    .object({ files: ZPage })
    .parse(result.ok ? result.data : result.error)
    .files.items.map(({ node }) => node.id);
};

const post = (body: FormData) => ({
  method: "POST",
  headers: {
    origin: "http://localhost",
  },
  body,
});

const uploadAs = async (
  userId: number,
  {
    name = "Site report",
    content,
    refuseCopy = false,
    batchId,
  }: {
    name?: string;
    content?: string;
    refuseCopy?: boolean;
    batchId?: string;
  } = {},
) => {
  const form = new FormData();

  form.append(
    "file",
    new File([`%PDF-${content ?? crypto.randomUUID()}`], `${name}.pdf`, {
      type: "application/pdf",
    }),
  );

  if (refuseCopy) {
    form.append("refuseCopy", "1");
  }

  if (batchId) {
    form.append("batchId", batchId);
  }

  const answer = await callRouteAs(
    userId,
    { pattern: "/api/files/upload", route: upload },
    "/api/files/upload",
    post(form),
  );

  return z
    .object({ id: z.string().optional(), copyOf: z.unknown().optional() })
    .parse(await answer.json());
};

const uploadFile = async (userId: number) => assertFound((await uploadAs(userId)).id, "file id");

const versionOf = async (fileId: string) => {
  const version = await db.query.fileVersions.findFirst({
    where: (row) => eq(row.fileId, fileId),
  });

  return assertFound(version, "version").id;
};

const statusOfFile = async (userId: number, fileId: string) => {
  const id = await versionOf(fileId);
  const pdf = await callRouteAs(
    userId,
    { pattern: "/api/files/pdf/:id", route: openPdf },
    `/api/files/pdf/${id}`,
  );

  return pdf.status;
};

/** A closed tender with one bid, whose file is in Files. */
const seedBid = async ({ admin, estateId, rivalId }: Estate) => {
  const [tender] = await db
    .insert(tenders)
    .values({
      estateId,
      createdById: admin.id,
      title: `${SECRET} tender`,
      description: "",
      closesAt: new Date(Date.now() + 150),
    })
    .returning();
  const [invite] = await db
    .insert(tenderInvites)
    .values({
      tenderId: tender.id,
      vendorId: rivalId,
      vendorName: `${SECRET} Rival`,
      email: "rival@example.com",
      tokenHash: tender.id,
    })
    .returning();
  const [bid] = await db
    .insert(tenderBids)
    .values({
      inviteId: invite.id,
      storageKey: "sealed",
      fileName: "sealed.pdf",
      size: 1,
      submittedAt: new Date(),
    })
    .returning();

  // Neither a late bid nor a new deadline is possible, so this waits for it to close.
  await setTimeout(160);

  const file = await seedFile({ estateId, name: `${SECRET} bid`, signedAt: null });

  await db
    .update(files)
    .set({
      bidId: bid.id,
    })
    .where(eq(files.id, file.id));

  return { tenderId: tender.id, bidId: bid.id, bidFileId: file.id };
};

const contextFor = (membership: Awaited<ReturnType<typeof getActiveMembership>>) =>
  createFateContext({
    sessionState: {
      session: {
        id: 1,
        expiresAt: new Date("2099-01-01T00:00:00Z"),
      },
      user: {
        id: 7,
        name: "Casey",
        email: "casey@example.com",
        emailVerified: true,
        avatarImageId: null,
        twoFactorEnabled: false,
        signature: null,
        whatsappNumber: null,
        banned: false,
      },
    },
    sessionCreatedAt: null,
    requestMetadata: {},
    loadMembership: async () => membership,
  });

/** The names whose rule lets a contractor in. */
const findAllowed = async (policy: Readonly<Record<string, PolicyRule>>) => {
  const ctx = contextFor({
    estateId: 1,
    role: EstateMemberRole.CONTRACTOR,
    isAdmin: false,
    vendorId: "vendor",
  });
  const allowed: Array<string> = [];

  for (const [name, rule] of Object.entries(policy)) {
    await enforcePolicy(ctx, rule).then(
      () => allowed.push(name),
      () => {},
    );
  }

  return allowed.toSorted();
};

// Whoever opens another to contractors adds it here, and a test below of what it hides from them.
const OPEN_TYPES = [
  "AppVersion",
  "EstateSearch",
  "Feed",
  "FeedPost",
  "File",
  "FileCopy",
  "FileSearch",
  "FilesPage",
  "InvitingTeam",
  "Issue",
  "IssuesPage",
  "Notifications",
  "PasskeyProof",
  "SecurityAuditLog",
  "SecurityAuditLogsPage",
  "TeamEmail",
  "TeamInvitation",
  "TeamInvitations",
  "Viewer",
];

const OPEN_MUTATIONS = [
  "envelope.delete",
  "feed.read",
  "feedPost.comment",
  "feedPost.deleteComment",
  "feedPost.react",
  "feedPost.reactToComment",
  "feedback.send",
  "issue.addFile",
  "issue.comment",
  "issue.create",
  "issue.deleteComment",
  "issue.editComment",
  "issue.follow",
  "issue.read",
  "issue.readAll",
  "issue.update",
  "notifications.read",
  "passkeyProof.confirm",
  "passkeyProof.createChallenge",
  "passkeyProof.sendCode",
  "teamEmail.delete",
  "viewer.confirmEmailChange",
  "viewer.updateProfile",
];

/** What each route gives a contractor. */
const ROUTES = {
  /** Their account, or nothing about the estate. */
  own: [
    "account/avatar",
    "avatar/[id]",
    "certificate-status",
    "dev/storage",
    "feedback/[id]/index",
    "health",
    "setup",
    "team-email/verify",
    "theme",
  ],
  /** Whoever holds the link, signed in or not. */
  link: [
    "bid/[token]/company",
    "bid/[token]/decline",
    "bid/[token]/file",
    "bid/[token]/index",
    "csc/[...path]",
    "files/[token]",
    "files/token/[token]/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/dataId/[documentDataId]/[version]/item.pdf",
    "files/token/[token]/envelopeItem/[envelopeItemId]/download/[version]",
    "files/token/[token]/envelopeItem/[envelopeItemId]/download/index",
    "files/token/[token]/envelopeItem/[envelopeItemId]/index",
    "invite/[token]/accept",
    "invite/[token]/decline",
    "invite/[token]/register",
    "sign/[token]/access-auth-email",
    "sign/[token]/complete",
    "sign/[token]/confirm/challenge",
    "sign/[token]/confirm/index",
    "sign/[token]/csc",
    "sign/[token]/field",
    "sign/[token]/items",
    "sign/[token]/reject",
    "sign/[token]/status",
  ],
  /** Only the files they may see. */
  shared: ["files/pdf/[id]", "files/preview/[id]", "files/upload"],
  refused: [
    "files/envelope/[envelopeId]/certificate.pdf",
    "files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/dataId/[documentDataId]/[version]/item.pdf",
    "files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/download/[version]",
    "files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/download/index",
    "files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/index",
    "files/envelope/[envelopeId]/envelopeItem/[envelopeItemId]/replace-pdf",
    "files/envelope/create",
    "issues/transcribe",
    "tenders/bids/[id]",
    "vendors/logo",
  ],
};

type AnyView = { fields: object };

const isView = (field: unknown): field is AnyView =>
  typeof field === "object" && field !== null && "fields" in field;

/** Every field there is to ask of a type, as the client names them. */
const fieldsOf = (view: AnyView): Array<string> =>
  Object.entries<unknown>({ ...view.fields }).flatMap(([name, field]) =>
    isView(field) ? fieldsOf(field).map((inner) => `${name}.${inner}`) : name,
  );

describe("what is open to a contractor", () => {
  it("is a short list of types and mutations, which has to grow on purpose", async () => {
    expect(await findAllowed(TYPE_POLICY)).toEqual(OPEN_TYPES);
    expect(await findAllowed(MUTATION_POLICY)).toEqual(OPEN_MUTATIONS);
    expect(Object.keys(AREA_MUTATIONS)).toEqual(expect.arrayContaining(OPEN_MUTATIONS));
  });

  it("is said for every route there is", () => {
    const routes = Object.keys(import.meta.glob("../../routes/api/**/*.ts")).map((path) =>
      path.replace("../../routes/api/", "").replace(/\.ts$/, ""),
    );

    expect(Object.values(ROUTES).flat().toSorted()).toEqual(routes.toSorted());
  });

  it("never holds anything of the estate that wasn't shared, whichever type and id they ask for", async () => {
    const estate = await seedEstate();
    const { admin, council, contractor, estateId, vendorId, rivalId } = estate;
    const { tenderId, bidId, bidFileId } = await seedBid(estate);
    const hidden = await openIssue(council.id, `${SECRET} dispute`);
    const secretFile = await seedFile({ estateId, name: `${SECRET} file`, vendor: "Other" });
    const pending = await seedPendingDocument(admin, estateId, ["signer@example.com"], {
      createDocumentOptions: { title: `${SECRET} contract` },
    });

    // Named on it, which isn't sharing it.
    await mutate(council.id, "issue.addVendor", { id: hidden, vendor: "Example Consultants" });
    await mutate(council.id, "issue.addFile", { id: hidden, fileId: secretFile.id });

    const ids = [
      hidden,
      secretFile.id,
      bidFileId,
      bidId,
      tenderId,
      pending.id,
      vendorId,
      rivalId,
      String(estateId),
      String(admin.id),
      String(contractor.id),
    ];

    for (const { name, source } of AREA_TYPES) {
      // All of every post's files at once is more than one request may ask for. `FeedPost` is asked for them.
      const select = fieldsOf(source.view).filter((field) => !field.startsWith("posts.files."));

      // It is asked for by the estate's number, and no other id fits its column.
      const askedIds = name === "TeamEmail" ? [String(estateId)] : ids;

      const result = await callFateAs(contractor.id, {
        kind: "byId",
        type: name,
        ids: askedIds,
        select,
      });

      // An open one has to answer, or it would hide nothing here only because it was asked wrongly.
      expect(result.ok, `${name}: ${JSON.stringify(result)}`).toBe(OPEN_TYPES.includes(name));

      for (const hiddenText of [SECRET, admin.email, council.email]) {
        expect(JSON.stringify(result), name).not.toContain(hiddenText);
      }
    }
  });

  it("isn't the estate's documents, bids, logos or recordings through a route", async () => {
    const estate = await seedEstate();
    const { admin, contractor, estateId, rivalId } = estate;
    const { bidId } = await seedBid(estate);
    const { id, envelopeItems: items } = await seedDraftDocument(admin, estateId, []);
    const envelope = `/api/files/envelope/${id}`;
    const item = `${envelope}/envelopeItem/${items[0].id}`;
    const itemPattern = "/api/files/envelope/:envelopeId/envelopeItem/:envelopeItemId";
    const form = () => {
      const body = new FormData();

      body.append("estateId", String(estateId));
      body.append("vendorId", rivalId);
      body.append("payload", JSON.stringify({ title: "Planted" }));
      body.append("file", new File(["%PDF-x"], "x.pdf", { type: "application/pdf" }));

      return post(body);
    };

    const answers = [
      await callRouteAs(
        contractor.id,
        { pattern: "/api/files/envelope/create", route: createEnvelope },
        "/api/files/envelope/create",
        form(),
      ),
      await callRouteAs(
        contractor.id,
        { pattern: `${itemPattern}/replace-pdf`, route: replacePdf },
        `${item}/replace-pdf`,
        form(),
      ),
      await callRouteAs(
        contractor.id,
        { pattern: "/api/files/envelope/:envelopeId/certificate.pdf", route: getCertificate },
        `${envelope}/certificate.pdf?estateId=${estateId}`,
      ),
      await callRouteAs(contractor.id, { pattern: itemPattern, route: viewItem }, item),
      await callRouteAs(
        contractor.id,
        { pattern: `${itemPattern}/download`, route: downloadItem },
        `${item}/download`,
      ),
      await callRouteAs(
        contractor.id,
        { pattern: "/api/tenders/bids/:id", route: openBid },
        `/api/tenders/bids/${bidId}`,
      ),
      await callRouteAs(
        contractor.id,
        { pattern: "/api/issues/transcribe", route: transcribe },
        "/api/issues/transcribe",
        form(),
      ),
      await callRouteAs(
        contractor.id,
        { pattern: "/api/vendors/logo", route: setLogo },
        "/api/vendors/logo",
        form(),
      ),
    ];

    for (const answer of answers) {
      expect([401, 403, 404], answer.url).toContain(answer.status);
    }
  });

  it("isn't a contract to delete, or the estate's email and map in the session", async () => {
    const { admin, contractor, estateId } = await seedEstate();
    const { id } = await seedDraftDocument(admin, estateId, [contractor]);
    const { id: unrelated } = await seedDraftDocument(admin, estateId, []);
    const remove = async (envelopeId: string) =>
      await mutate(contractor.id, "envelope.delete", {
        estateId,
        id: `${estateId}:${envelopeId}`,
      });

    // Someone asked to sign puts away their own copy, and the estate's stays.
    await remove(id);
    expect(await remove(unrelated)).toMatchObject({ ok: false });

    for (const each of [id, unrelated]) {
      expect(await db.query.envelopes.findFirst({ where: eq(envelopes.id, each) })).toMatchObject({
        deletedAt: null,
      });
    }

    expect(await getTeamSession(contractor.id)).toMatchObject({ teamEmail: null, hasMap: false });
  });

  it("is only the pages of home, Issues, Files and search, and their account", async () => {
    const { contractor, council } = await seedEstate();
    const title = `${SECRET} dispute`;

    await openIssue(council.id, title);

    for (const [path, landing] of [
      ["/", "/"],
      ["/issues", "/issues"],
      ["/files", "/files"],
      ["/search?q=dispute", "/search?q=dispute"],
      ["/tenders", "/"],
      ["/vendors", "/"],
      ["/equipment", "/"],
      ["/map", "/"],
      ["/settings/estate", "/"],
      ["/settings", "/settings"],
    ]) {
      expect(await landOnPageAs(contractor.id, path), path).toEqual({ status: 200, path: landing });
      expect(await (await openPageAs(contractor.id, landing)).text(), path).not.toContain(title);
    }
  });
});

describe("the issues a contractor sees", () => {
  it("are the ones their vendor opened or was let into, for everyone who works there", async () => {
    const { council, contractor, colleague, rival, vendorId } = await seedEstate();
    const theirs = await openIssue(contractor.id, "Weekly updates");
    const shared = await openIssue(council.id, "Lobby tiles");
    const hidden = await openIssue(council.id, "Dispute");

    await share(shared, vendorId, council.id);

    for (const { id } of [contractor, colleague]) {
      expect((await listIssues(id)).toSorted()).toEqual([theirs, shared].toSorted());
    }

    expect(await listIssues(rival.id)).toEqual([]);
    expect(await readIssue(rival.id, theirs)).toBeNull();
    expect((await listIssues(council.id)).toSorted()).toEqual([theirs, shared, hidden].toSorted());
  });

  it("are gone once they are no longer shared, or the membership ended", async () => {
    const { council, contractor, colleague, vendorId } = await seedEstate();
    const id = await openIssue(council.id, "Lobby tiles");

    await share(id, vendorId, council.id);
    expect(await listIssues(contractor.id)).toEqual([id]);

    await stopSharing(id, vendorId, council.id);
    expect(await listIssues(contractor.id)).toEqual([]);

    await share(id, vendorId, council.id);
    await db
      .update(estateMembers)
      .set({
        endedAt: new Date(),
      })
      .where(eq(estateMembers.userId, colleague.id));

    expect(await readIssue(contractor.id, id)).toMatchObject({ id });
    expect(await readIssue(colleague.id, id)).toBeNull();
  });

  it("answer like one that doesn't exist when they aren't theirs, whatever they try", async () => {
    const { council, contractor, colleague } = await seedEstate();
    const hidden = await openIssue(council.id, "Dispute");
    const fileId = await uploadFile(contractor.id);

    await comment(council.id, hidden, "Between us");

    const [{ id: commentId }] = await db
      .select()
      .from(issueComments)
      .where(eq(issueComments.issueId, hidden));
    const attempts = (id: string, onComment: string) => [
      { name: "issue.update", input: { id, status: "DONE" } },
      { name: "issue.comment", input: { id, text: "Hello", fileIds: [] } },
      { name: "issue.follow", input: { id, isFollowing: true } },
      { name: "issue.read", input: { id } },
      { name: "issue.addFile", input: { id, fileId } },
      { name: "issue.editComment", input: { commentId: onComment, text: "Changed" } },
      { name: "issue.deleteComment", input: { commentId: onComment } },
    ];

    const before = await readIssue(council.id, hidden);

    for (const { id } of [contractor, colleague]) {
      const missing = attempts("issue_missing", "issue_comment_missing");

      for (const [index, { name, input }] of attempts(hidden, commentId).entries()) {
        const refused = await mutate(id, name, input);

        expect(refused, name).toMatchObject({ ok: false });
        expect(refused, name).toEqual(await mutate(id, name, missing[index].input));
      }
    }

    // Refusing the answer isn't enough: nothing may have been written either.
    expect(await readIssue(council.id, hidden)).toEqual(before);
  });

  it("tell nothing of tenders, bids, signing, other vendors or addresses", async () => {
    const estate = await seedEstate();
    const { admin, council, contractor, estateId, vendorId } = estate;
    const { tenderId, bidFileId } = await seedBid(estate);
    const contract = await seedPendingDocument(admin, estateId, ["signer@example.com"], {
      createDocumentOptions: { title: "Painting contract" },
    });
    const { fileId } = assertFound(
      await db.query.envelopeItems.findFirst({ where: eq(envelopeItems.envelopeId, contract.id) }),
      "envelope item",
    );
    const id = await openIssue(council.id, "Pick a painter");

    await share(id, vendorId, council.id);
    await mutate(council.id, "issue.addFile", { id, fileId });
    await comment(council.id, id, `${SECRET} words`);

    const [{ id: commentId }] = await db
      .select()
      .from(issueComments)
      .where(eq(issueComments.issueId, id));

    await mutate(council.id, "issue.editComment", { commentId, text: "Please quote" });

    const before = await readIssue(contractor.id, id);

    // Later than the comment, so they would be the news.
    await mutate(council.id, "issue.addTender", { id, tenderId });
    await mutate(council.id, "issue.addVendor", { id, vendor: `${SECRET} Rival` });
    await mutate(council.id, "issue.addFile", { id, fileId: bidFileId });
    await db.transaction(async (tx) => {
      await recordEvent(tx, {
        kind: "esignature.sent",
        estateId,
        actor: { userId: admin.id },
        thingId: contract.id,
        data: { title: "Painting contract", signerCount: 1 },
      });
    });
    await db
      .update(issues)
      .set({
        lastUpdateAt: new Date(Date.now() + 60_000),
      })
      .where(eq(issues.id, id));

    const issue = await readIssue(contractor.id, id);

    expect(issue).toEqual(before);
    expect(issue).toMatchObject({
      news: "Council: Please quote",
      vendors: [{ id: vendorId }],
      activity: {
        tenders: [],
        contracts: [],
        files: [{ id: fileId }],
      },
    });
    expect(JSON.stringify(issue)).not.toContain(SECRET);
    expect(JSON.stringify(issue)).not.toMatch(/@/);

    // What the open issue asks for as it refreshes is read another way.
    const refreshed = ["id", "updatedAt", "isUnread", "activity"];
    const again = await readIssue(contractor.id, id, refreshed);

    expect(before).toMatchObject(z.looseObject({ activity: z.looseObject({}) }).parse(again));
    expect(JSON.stringify(await readIssue(council.id, id))).toContain(`${SECRET} tender`);
  });

  it("never show an address in place of a name", async () => {
    const { council, contractor } = await seedEstate();

    await db.execute(`update "user" set "name" = '' where "id" = ${council.id}`);

    const id = await openIssue(contractor.id, "Lobby tiles");

    await mutate(council.id, "issue.update", { id, ownerId: council.id });
    await mutate(council.id, "issue.follow", { id, isFollowing: true });
    await comment(council.id, id, "Noted");

    const text = JSON.stringify(await readIssue(contractor.id, id));

    expect(text).toContain("Noted");
    expect(text).not.toContain(council.email);
  });
});

describe("sharing an issue", () => {
  it("tells the vendor's people, for whom it's unread however old it is", async () => {
    const { council, contractor, colleague, rival, vendorId } = await seedEstate();
    const id = await openIssue(council.id, "Lobby tiles");

    await share(id, vendorId, council.id);
    await mutate(contractor.id, "issue.read", { id });
    expect(await readIssue(contractor.id, id)).toMatchObject({ isUnread: false });
    await stopSharing(id, vendorId, council.id);
    await share(id, vendorId, council.id);

    for (const { id: userId } of [contractor, colleague]) {
      expect(await readIssue(userId, id)).toMatchObject({ isUnread: true });
      expect(await isTold(userId, "with you")).toBe(true);
    }

    expect(await readBell(rival.id)).toEqual([]);
    expect(JSON.stringify(await readIssue(council.id, id))).toContain(
      "Council Example shared it with Example Consultants",
    );
    expect(JSON.stringify(await readIssue(contractor.id, id))).not.toContain("shared it with");
  });

  it("is only for the estate's own people, with a vendor whose people have access", async () => {
    const { admin, council, contractor, rivalId, vendorId } = await seedEstate();
    const theirs = await openIssue(contractor.id, "Weekly updates");
    const nobodys = await seedVendor(admin.id, "Nobody Example");

    for (const name of ["issue.share", "issue.stopSharing"]) {
      for (const each of [rivalId, vendorId]) {
        expect(
          refusalCodeOf(await mutate(contractor.id, name, { id: theirs, vendorId: each })),
        ).toBe(AppErrorCode.UNAUTHORIZED);
      }
    }

    const elsewhere = await seedEstate();

    for (const each of [nobodys, elsewhere.vendorId]) {
      expect(
        refusalCodeOf(await mutate(council.id, "issue.share", { id: theirs, vendorId: each })),
      ).toBe(AppErrorCode.INVALID_REQUEST);
    }
  });

  it("ends with the issue going to whoever gets new ones, and nothing more in their bell", async () => {
    const { admin, council, contractor, colleague, vendorId } = await seedEstate();
    const id = await openIssue(council.id, "Lobby tiles");

    await share(id, vendorId, council.id);
    await mutate(council.id, "issue.update", { id, ownerId: contractor.id });
    await mutate(colleague.id, "issue.follow", { id, isFollowing: true });
    expect(await isTold(contractor.id, "gave you")).toBe(true);
    await comment(council.id, id, "Ask @Robin Example");
    expect(await isTold(colleague.id, "mentioned you")).toBe(true);

    expect(await stopSharing(id, vendorId, council.id)).toMatchObject({ ok: true });
    expect(await readIssue(council.id, id)).toMatchObject({
      ownerName: admin.name,
      followers: [{ userId: council.id }],
    });

    await comment(council.id, id, "Between us, @Casey Example");

    for (const { id: userId } of [contractor, colleague]) {
      expect(await readBell(userId)).toEqual([]);
    }

    // What was said meanwhile never rang, so it doesn't turn up if it's shared again.
    const told = await db.query.notifications.findMany({
      where: eq(notifications.userId, contractor.id),
    });

    expect(told.map(({ kind }) => kind).toSorted()).toEqual([
      "issues.assigned",
      "issues.commented",
      "issues.shared",
    ]);
  });

  it("can't end for one they opened, nor by taking the vendor's name off", async () => {
    const { council, contractor, vendorId } = await seedEstate();
    const theirs = await openIssue(contractor.id, "Weekly updates");
    const shared = await openIssue(council.id, "Lobby tiles");

    await share(shared, vendorId, council.id);

    expect(refusalCodeOf(await stopSharing(theirs, vendorId, council.id))).toBe(
      AppErrorCode.INVALID_REQUEST,
    );
    expect(
      refusalCodeOf(await mutate(council.id, "issue.removeVendor", { id: shared, vendorId })),
    ).toBe(AppErrorCode.INVALID_REQUEST);
    expect((await listIssues(contractor.id)).toSorted()).toEqual([theirs, shared].toSorted());
  });

  it("doesn't tell them of signing or bids, or anyone's address", async () => {
    const { council, contractor, estateId, vendorId } = await seedEstate();
    const id = await openIssue(council.id, "Pick a painter");

    await db.execute(`update "user" set "name" = '' where "id" = ${council.id}`);
    await share(id, vendorId, council.id);
    await mutate(contractor.id, "issue.follow", { id, isFollowing: true });
    await db.transaction(async (tx) => {
      await recordEvent(tx, {
        kind: "issues.signed",
        estateId,
        actor: null,
        thingId: id,
        data: { title: "Pick a painter", contract: `${SECRET} contract` },
      });
    });

    const told = JSON.stringify(await readBell(contractor.id));

    expect(told).toContain("with you");
    expect(told).not.toContain(SECRET);
    expect(told).not.toContain("@");

    await mutate(council.id, "issue.update", { id, status: "DOING" });
    expect(await isTold(contractor.id, "started on")).toBe(true);
  });

  it("shows on home, which says who a contractor works for and who reads a comment", async () => {
    const { council, contractor } = await seedEstate();
    const id = await openIssue(contractor.id, "Weekly updates");

    await comment(contractor.id, id, "Week one");

    const feed = await callFateAs(council.id, {
      kind: "query",
      name: "feed",
      select: ["posts.sharedWith", "posts.events", "posts.comments"],
      selectionArgs: { posts: { first: 1 } },
    });

    expect(feed).toMatchObject({
      ok: true,
      data: {
        posts: {
          items: [
            {
              node: {
                sharedWith: ["Example Consultants"],
                events: expect.arrayContaining([
                  expect.objectContaining({ actorVendor: "Example Consultants" }),
                ]),
                comments: [{ authorVendor: "Example Consultants" }],
              },
            },
          ],
        },
      },
    });
    expect(await readIssue(council.id, id)).toMatchObject({
      activity: {
        entries: expect.arrayContaining([
          expect.objectContaining({ kind: "comment", byVendor: "Example Consultants" }),
          expect.objectContaining({ text: "Casey Example (Example Consultants) opened it" }),
        ]),
      },
    });
  });
});

const searchAs = async (userId: number, query: string) => {
  const everywhere = await callFateAs(userId, {
    kind: "query",
    name: "estateSearch",
    args: { query },
    select: ["hits", "tags", "total", "counts", "goTo"],
  });
  const inFiles = await callFateAs(userId, {
    kind: "query",
    name: "fileSearch",
    args: { query },
    select: ["fileIds"],
  });

  return {
    ...z
      .object({
        hits: z.array(ZId.extend({ status: z.unknown().optional() })),
        tags: z.array(z.unknown()),
        total: z.number(),
      })
      .parse(everywhere.ok ? everywhere.data : everywhere.error),
    ...z.object({ fileIds: z.array(z.string()) }).parse(inFiles.ok ? inFiles.data : inFiles.error),
  };
};

const NOTHING = { hits: [], tags: [], total: 0, fileIds: [] };

const ZFeed = z.object({
  newCount: z.number(),
  posts: z.object({
    items: z.array(
      z.object({
        node: z.object({
          id: z.string(),
          activeAt: z.number(),
          isOwn: z.boolean(),
          album: z.string().nullable(),
          count: z.number(),
          issue: z.object({ title: z.string() }).nullable(),
          events: z.array(
            z.object({ kind: z.string(), title: z.string(), actorVendor: z.string().nullable() }),
          ),
          reactions: z.array(z.object({ name: z.string() })),
          comments: z.array(
            z.object({
              id: z.string(),
              text: z.string(),
              photos: z.array(z.object({ name: z.string() })).default([]),
            }),
          ),
          canComment: z.boolean(),
          isReadOnly: z.boolean(),
          files: z.object({ items: z.array(z.object({ node: ZId })) }),
        }),
      }),
    ),
  }),
});

const FEED_FIELDS = [
  "newCount",
  ...[
    "id",
    "activeAt",
    "isOwn",
    "album",
    "count",
    "issue",
    "state",
    "events",
    "reactions",
    "comments",
    "canComment",
    "isReadOnly",
    "sharedWith",
    "files.id",
  ].map((field) => `posts.${field}`),
];

/** Their feed, and all of what was sent for it. */
const readHome = async (userId: number) => {
  const result = await callFateAs(userId, {
    kind: "query",
    name: "feed",
    select: FEED_FIELDS,
    selectionArgs: { posts: { first: 50 } },
  });
  const { newCount, posts } = ZFeed.parse(result.ok ? result.data : result.error);

  return {
    newCount,
    posts: posts.items.map(({ node }) => node),
    sent: JSON.stringify(result),
  };
};

const respond = async (userId: number, name: string, input: object) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: `feedPost.${name}`,
    input,
    select: ["id", "reactions", "comments"],
  });

const readPhotos = async (userId: number) =>
  (await readHome(userId)).posts.flatMap(({ comments }) =>
    comments.flatMap((each) => each.photos.map(({ name }) => name)),
  );
const linkInIssue = async ({
  estateId,
  userId,
  id,
  ...linked
}: {
  estateId: number;
  userId: number;
  id: string;
  linked: string;
  isFile?: boolean;
}) => {
  await db.transaction(async (tx) => {
    await recordEvent(tx, {
      kind: "issues.linked",
      estateId,
      actor: { userId },
      thingId: id,
      data: { title: "Repaint the ramp", ...linked },
    });
  });
};

const LIKE = { emoji: "👍", isOn: true };

describe("a contractor's home", () => {
  it("has only the issues they can see, earlier posts too, until they no longer can", async () => {
    const { council, contractor, vendorId } = await seedEstate();
    const id = await openIssue(council.id, "Weekly updates");

    await openIssue(council.id, `${SECRET} dispute`);
    await comment(council.id, id, "Before it was shared");
    expect((await readHome(contractor.id)).posts).toEqual([]);

    await share(id, vendorId, council.id);

    const { posts, sent } = await readHome(contractor.id);

    expect(posts).toMatchObject([
      {
        issue: { title: "Weekly updates" },
        comments: [{ text: "Before it was shared" }],
        canComment: true,
        isReadOnly: false,
      },
    ]);
    expect(sent).not.toContain(SECRET);

    await stopSharing(id, vendorId, council.id);
    expect((await readHome(contractor.id)).posts).toEqual([]);
    expect(refusalCodeOf(await respond(contractor.id, "react", { id: posts[0].id, ...LIKE }))).toBe(
      AppErrorCode.NOT_FOUND,
    );
  });

  it("shows and counts only the files of a post that they can see", async () => {
    const { council, contractor, colleague, vendorId } = await seedEstate();
    const fileIds = [];
    const batchId = nanoid();

    for (const name of ["Colour plan", `${SECRET} plan`, `${SECRET} budget`, "Colour chart"]) {
      const { id } = await uploadAs(council.id, { name, batchId });

      fileIds.push(assertFound(id, "file id"));
    }

    expect((await readHome(contractor.id)).posts).toEqual([]);

    // Not the uploader, or it would be taken out of the post.
    const issueId = await openIssue(colleague.id, "Pick a colour");

    await share(issueId, vendorId, council.id);
    await db.insert(issueFiles).values({
      issueId,
      fileId: fileIds[0],
      createdAt: new Date(),
    });

    const { posts, sent } = await readHome(contractor.id);
    const post = assertFound(
      posts.find(({ issue }) => issue === null),
      "post",
    );

    expect(post).toMatchObject({
      album: null,
      count: 1,
      events: [{ title: "Colour plan" }],
      files: { items: [{ node: { id: fileIds[0] } }] },
    });
    expect(sent).not.toContain(SECRET);
    expect((await readHome(council.id)).posts.find(({ id }) => id === post.id)?.album).toBe(
      "4 files",
    );

    await db.insert(issueFiles).values({
      issueId,
      fileId: fileIds[3],
      createdAt: new Date(),
    });

    const album = await readHome(contractor.id);

    expect(album.posts.find(({ id }) => id === post.id)).toMatchObject({
      album: "2 files",
      files: { items: [{ node: { id: fileIds[3] } }, { node: { id: fileIds[0] } }] },
    });
    expect(album.sent).not.toContain(SECRET);
    expect(album.sent).not.toContain(fileIds[1]);
  });

  it("leaves what staff say about a file to them", async () => {
    const { council, contractor } = await seedEstate();

    await uploadFile(contractor.id);

    const [{ id }] = (await readHome(council.id)).posts;

    await respond(council.id, "react", { id, ...LIKE });
    await respond(council.id, "comment", { id, text: `${SECRET} opinion` });

    const { posts, newCount, sent } = await readHome(contractor.id);

    expect(posts).toMatchObject([
      { id, isOwn: true, reactions: [], comments: [], canComment: false, isReadOnly: true },
    ]);
    expect(sent).not.toContain(SECRET);
    expect(newCount).toBe(0);

    for (const [name, input] of [
      ["react", LIKE],
      ["comment", { text: "Hello" }],
      ["reactToComment", { commentId: "any", ...LIKE }],
      ["deleteComment", { commentId: "any" }],
    ] as const) {
      expect(refusalCodeOf(await respond(contractor.id, name, { id, ...input })), name).toBe(
        AppErrorCode.UNAUTHORIZED,
      );
    }
  });

  it("doesn't move, count or mention what they can't see happen to an issue", async () => {
    const { council, contractor, estateId, vendorId } = await seedEstate();
    const id = await openIssue(council.id, `${SECRET} old name`);

    await mutate(council.id, "issue.update", { id, title: "Repaint the ramp" });
    await share(id, vendorId, council.id);
    await mutate(contractor.id, "feed.read", { upTo: Date.now() + 1000 });

    const before = await readHome(contractor.id);

    await setTimeout(5);
    await db.transaction(async (tx) => {
      for (const linked of [`${SECRET} tender`, `${SECRET} vendor`]) {
        await recordEvent(tx, {
          kind: "issues.linked",
          estateId,
          actor: { userId: council.id },
          thingId: id,
          data: { title: "Repaint the ramp", linked },
        });
      }

      await recordEvent(tx, {
        kind: "issues.signed",
        estateId,
        actor: null,
        thingId: id,
        data: { title: "Repaint the ramp", contract: `${SECRET} contract` },
      });
    });

    const after = await readHome(contractor.id);

    expect(after).toEqual(before);
    expect(after.sent).not.toContain(SECRET);
    expect(after.posts[0].events.map(({ kind }) => kind)).toEqual(["issues.opened"]);
    expect((await readHome(council.id)).posts[0].activeAt).toBeGreaterThan(after.posts[0].activeAt);

    await linkInIssue({ estateId, userId: council.id, id, linked: "Colour plan", isFile: true });

    const withFile = await readHome(contractor.id);

    expect(withFile.sent).toContain("Colour plan");
    expect(withFile.newCount).toBe(1);

    // One the same person links just after doesn't take the file's line with it.
    await setTimeout(5);
    await linkInIssue({ estateId, userId: council.id, id, linked: `${SECRET} bid` });
    expect(await readHome(contractor.id)).toEqual(withFile);

    // It did before those were kept apart, and the line of a file could count them.
    await db
      .update(feedPostEvents)
      .set({ data: { title: "Repaint the ramp", linked: "Colour plan", isFile: true, more: 2 } })
      .where(
        inArray(
          feedPostEvents.eventId,
          db
            .select({ id: events.id })
            .from(events)
            .where(and(eq(events.thingId, id), sql`${events.data} ->> 'isFile' = 'true'`)),
        ),
      );
    expect((await readHome(council.id)).sent).toContain("Colour plan and 2 more");
    expect((await readHome(contractor.id)).sent).not.toContain("2 more");
  });

  it("names nobody by their address, and no other vendor that can't see the issue", async () => {
    const { admin, council, contractor, rival, vendorId } = await seedEstate();
    const id = await openIssue(rival.id, "Peeling paint");

    await share(id, vendorId, council.id);
    await comment(rival.id, id, "It started in May");

    expect((await readHome(contractor.id)).sent).toContain(`${SECRET} Rival`);
    await db
      .update(estateMembers)
      .set({ vendorId: await seedVendor(admin.id, `${SECRET} Rival again`) })
      .where(eq(estateMembers.userId, rival.id));
    await db.update(users).set({ name: "" }).where(eq(users.id, council.id));
    await mutate(council.id, "issue.update", { id, status: "DOING" });
    await comment(council.id, id, "Looking at it");

    const [{ id: postId, comments }] = (await readHome(council.id)).posts;

    await respond(council.id, "react", { id: postId, ...LIKE });
    await respond(council.id, "reactToComment", { id: postId, commentId: comments[0].id, ...LIKE });

    const { posts, sent } = await readHome(contractor.id);

    expect(posts[0].reactions).toEqual([expect.objectContaining({ name: "someone" })]);
    expect(posts[0].comments).toHaveLength(2);
    expect(sent).not.toContain("@");
    expect(sent).not.toContain("Rival again");
  });

  it("shows the photos of a comment, but no bid's and none in the trash", async () => {
    const estate = await seedEstate();
    const { council, contractor, vendorId } = estate;
    const { bidFileId: bid } = await seedBid(estate);
    const id = await openIssue(council.id, "Weekly updates");
    const ramp = await uploadFile(council.id);
    const wall = await uploadFile(council.id);

    for (const [fileId, name] of [
      [ramp, "Ramp"],
      [wall, "Wall"],
      [bid, "Bid"],
    ] as const) {
      await db.update(files).set({ name, contentType: "image/jpeg" }).where(eq(files.id, fileId));
      await db
        .update(fileVersions)
        .set({ previewKey: `previews/${name}` })
        .where(eq(fileVersions.fileId, fileId));
    }

    await comment(council.id, id, "", [ramp, wall, bid]);
    await share(id, vendorId, council.id);

    expect((await readPhotos(council.id)).toSorted()).toEqual(["Bid", "Ramp", "Wall"]);
    expect((await readPhotos(contractor.id)).toSorted()).toEqual(["Ramp", "Wall"]);

    await db
      .update(files)
      .set({ deletedAt: new Date(), deletedById: council.id })
      .where(eq(files.id, ramp));

    expect((await readPhotos(council.id)).toSorted()).toEqual(["Bid", "Wall"]);
    expect(await readPhotos(contractor.id)).toEqual(["Wall"]);
  });

  it("takes their comment on an issue's post as one on the issue, and their reactions", async () => {
    const { council, contractor, colleague } = await seedEstate();
    const id = await openIssue(contractor.id, "Weekly updates");
    const [{ id: postId }] = (await readHome(colleague.id)).posts;

    expect(await respond(colleague.id, "comment", { id: postId, text: "Week one" })).toMatchObject({
      ok: true,
    });
    expect(await respond(colleague.id, "react", { id: postId, ...LIKE })).toMatchObject({
      ok: true,
    });
    expect(await readIssue(council.id, id)).toMatchObject({
      activity: {
        entries: expect.arrayContaining([expect.objectContaining({ text: "Week one" })]),
      },
    });

    const { newCount, posts } = await readHome(contractor.id);

    expect(posts).toMatchObject([
      { isOwn: false, comments: [{ text: "Week one" }], reactions: [{ name: "Robin Example" }] },
    ]);
    expect(newCount).toBe(0);
    await mutate(contractor.id, "feed.read", { upTo: Date.now() });
    await setTimeout(5);
    await comment(council.id, id, "Thank you");
    expect((await readHome(contractor.id)).newCount).toBe(1);
  });
});

describe("what a contractor finds", () => {
  it("is their issues and files, by name, by number and by what is inside", async () => {
    const { council, contractor, colleague, rival, estateId, vendorId } = await seedEstate();
    const shared = await openIssue(council.id, "Repaint the lobby");
    const plan = await seedFile({ estateId, name: "Lobby plan", signedAt: null });
    const hidden = await openIssue(council.id, "Lobby dispute");

    await seedFile({ estateId, name: "Lobby minutes", signedAt: null });
    await mutate(council.id, "issue.addFile", { id: shared, fileId: plan.id });
    await db.update(fileVersions).set({ text: "primer and topcoat" });
    await share(shared, vendorId, council.id);

    for (const { id } of [contractor, colleague]) {
      const { hits, total, fileIds } = await searchAs(id, "lobby");

      expect(hits.map((hit) => hit.id).toSorted()).toEqual([shared, plan.id].toSorted());
      expect(total).toBe(2);
      expect(fileIds).toEqual([plan.id]);
      expect(await searchAs(id, "topcoat")).toMatchObject({
        hits: [{ id: plan.id }],
        fileIds: [plan.id],
      });
      expect(await searchAs(id, "#1")).toMatchObject({ hits: [{ id: shared }] });
      expect(await searchAs(id, "#2")).toEqual(NOTHING);
    }

    expect(await searchAs(rival.id, "lobby")).toEqual(NOTHING);
    expect((await searchAs(council.id, "lobby")).hits.map((hit) => hit.id)).toContain(hidden);
  });

  it("doesn't say that a file is a contract, who signs it, whom it's about or what a tag is also called", async () => {
    const { admin, council, contractor, estateId, vendorId } = await seedEstate();
    const contract = await seedPendingDocument(admin, estateId, ["signer@example.com"], {
      createDocumentOptions: { title: "Painting agreement" },
    });
    const { fileId } = assertFound(
      await db.query.envelopeItems.findFirst({ where: eq(envelopeItems.envelopeId, contract.id) }),
      "envelope item",
    );
    const [tag] = await db
      .insert(categories)
      .values({ estateId, name: "Works", description: "", aliases: ["Overruns"] })
      .returning();
    const id = await openIssue(council.id, "Pick a painter");

    await db.insert(fileCategories).values({
      fileId,
      categoryId: tag.id,
      status: FileCategoryStatus.APPLIED,
      setBy: FiledValueSetBy.PERSON,
    });
    await db.insert(issueCategories).values({
      issueId: id,
      categoryId: tag.id,
    });
    await mutate(council.id, "file.update", { id: fileId, vendor: `${SECRET} Rival` });
    await mutate(council.id, "issue.addFile", { id, fileId });
    await share(id, vendorId, council.id);

    expect(await searchAs(contractor.id, "painting agreement")).toMatchObject({
      hits: [{ id: fileId, status: null }],
    });

    for (const words of ["signer@example.com", "waiting", SECRET, "overruns", "#works"]) {
      expect((await searchAs(council.id, words)).fileIds, words).toContain(fileId);
      expect(await searchAs(contractor.id, words), words).toEqual(NOTHING);
    }
  });

  it("isn't logged, which would say whether a record exists", async () => {
    const { contractor, council } = await seedEstate();
    const hidden = await openIssue(council.id, "Dispute");

    expect(
      refusalCodeOf(
        await mutate(contractor.id, "search.log", {
          query: "dispute",
          resultCount: 0,
          picked: { kind: "issue", id: hidden },
        }),
      ),
    ).toBe(AppErrorCode.UNAUTHORIZED);
  });
});

describe("what a contractor changes", () => {
  it("is an issue's status, and nothing else about it", async () => {
    const { council, contractor, vendorId } = await seedEstate();
    const id = await openIssue(council.id, "Lobby tiles");

    await share(id, vendorId, council.id);

    expect(
      await mutate(contractor.id, "issue.update", { id, status: "DONE" }, ["status"]),
    ).toMatchObject({ ok: true, data: { status: "DONE" } });

    for (const change of [
      { title: "Renamed" },
      { description: "Changed" },
      { ownerId: contractor.id },
      { dueOn: null },
      { categoryIds: [] },
    ]) {
      expect(
        refusalCodeOf(
          await mutate(contractor.id, "issue.update", { id, status: "TODO", ...change }),
        ),
      ).toBe(AppErrorCode.UNAUTHORIZED);
    }

    expect(await readIssue(council.id, id)).toMatchObject({
      title: "Lobby tiles",
      status: "DONE",
    });
  });

  it("is their own comments, and nobody else's", async () => {
    const { council, contractor, colleague } = await seedEstate();
    const id = await openIssue(contractor.id, "Weekly updates");

    await comment(contractor.id, id, "Week one");

    const [{ id: commentId }] = await db
      .select()
      .from(issueComments)
      .where(eq(issueComments.issueId, id));

    for (const name of ["issue.editComment", "issue.deleteComment"]) {
      expect(refusalCodeOf(await mutate(colleague.id, name, { commentId, text: "Changed" }))).toBe(
        AppErrorCode.UNAUTHORIZED,
      );
    }

    expect(
      await mutate(contractor.id, "issue.editComment", { commentId, text: "Week 1" }),
    ).toMatchObject({ ok: true });
    expect(await readIssue(council.id, id)).toMatchObject({ news: "Casey: Week 1" });
  });

  it("isn't who owns an issue, though someone can give them one they see", async () => {
    const { admin, council, contractor, estateId, vendorId } = await seedEstate();
    const id = await openIssue(council.id, "Lobby tiles");
    const give = async () =>
      await mutate(council.id, "issue.update", { id, ownerId: contractor.id }, ["ownerName"]);

    expect(await give()).toMatchObject({ ok: false });

    await share(id, vendorId, council.id);
    expect(await give()).toMatchObject({ ok: true, data: { ownerName: "Casey Example" } });

    expect(
      await mutate(admin.id, "team.updateSettings", {
        estateId,
        data: { issueOwnerId: contractor.id },
      }),
    ).toMatchObject({ ok: false });
  });

  it("doesn't tag someone who can't see the issue", async () => {
    const { council, contractor, rival } = await seedEstate();
    const id = await openIssue(council.id, "Dispute");

    await comment(council.id, id, "Ask @Casey Example and @Rival Example");

    for (const { id: userId } of [contractor, rival]) {
      expect(
        await db.query.notifications.findMany({ where: eq(notifications.userId, userId) }),
      ).toEqual([]);
    }
  });
});

describe("tagging by a contractor", () => {
  it("reaches whoever is on the issue, and nobody else at the estate", async () => {
    const { admin, council, contractor } = await seedEstate();
    const id = await openIssue(contractor.id, "Weekly updates");

    await comment(contractor.id, id, "Ask @Council Example and @Admin Example");
    expect(await isTold(council.id, "mentioned you")).toBe(false);
    expect(await isTold(admin.id, "mentioned you")).toBe(true);

    await mutate(council.id, "issue.follow", { id, isFollowing: true });

    const [{ id: commentId }] = await db
      .select()
      .from(issueComments)
      .where(eq(issueComments.issueId, id));

    await mutate(contractor.id, "issue.editComment", { commentId, text: "So, @Council Example?" });
    expect(await isTold(council.id, "mentioned you")).toBe(true);
  });
});

describe("the issues that name one another", () => {
  it("shows each reader only the ones they see", async () => {
    const { council, contractor, colleague, rival, vendorId } = await seedEstate();
    const tiles = await openIssue(council.id, "Lobby tiles");
    const dispute = await openIssue(council.id, `${SECRET} dispute`);
    const weekly = await openIssue(contractor.id, "Weekly updates");

    await share(tiles, vendorId, council.id);
    await comment(council.id, dispute, "They were late with #1");
    await comment(contractor.id, weekly, "Fixed #1. We can’t see #2 or #99");

    for (const { id } of [contractor, colleague]) {
      expect(await findMentionsOf(id, tiles)).toEqual([3]);
      expect(JSON.stringify(await readIssue(id, weekly))).not.toContain(SECRET);
    }

    expect(await findMentionsOf(council.id, tiles)).toEqual([3, 2]);
    expect(await findMentionsOf(council.id, dispute)).toEqual([3]);
    expect(await readIssue(rival.id, tiles)).toBeNull();
  });

  it("answers a contractor the same for a number that's hidden as for one that isn't used", async () => {
    const { council, contractor } = await seedEstate();

    await openIssue(council.id, "Dispute");

    const weekly = await openIssue(contractor.id, "Weekly updates");
    const hidden = await comment(contractor.id, weekly, "See #1");
    const unused = await comment(contractor.id, weekly, "See #99");

    expect(hidden.ok).toBe(true);
    expect(unused).toEqual(hidden);
  });
});

describe("the files a contractor sees", () => {
  it("are what their vendor uploaded and what is on its issues, in the list and by address", async () => {
    const { council, contractor, colleague, rival, estateId, vendorId } = await seedEstate();
    const report = await uploadFile(contractor.id);
    const plan = await seedFile({ estateId, name: "Floor plan", signedAt: null });
    const hidden = await seedFile({ estateId, name: "Minutes", signedAt: null });
    const id = await openIssue(council.id, "Lobby tiles");

    await mutate(council.id, "issue.addFile", { id, fileId: plan.id });
    await share(id, vendorId, council.id);

    for (const { id: userId } of [contractor, colleague]) {
      expect((await listFiles(userId)).toSorted()).toEqual([report, plan.id].toSorted());
      expect(await statusOfFile(userId, report)).toBe(200);
      expect(await statusOfFile(userId, plan.id)).toBe(200);
      expect(await statusOfFile(userId, hidden.id)).toBe(404);
    }

    expect(await listFiles(rival.id)).toEqual([]);
    expect(await statusOfFile(rival.id, report)).toBe(404);

    await stopSharing(id, vendorId, council.id);

    expect(await listFiles(contractor.id)).toEqual([report]);
    expect(await statusOfFile(contractor.id, plan.id)).toBe(404);
    expect(await statusOfFile(council.id, report)).toBe(200);
  });

  it("have no picture to open either when they aren't theirs", async () => {
    const { contractor, estateId } = await seedEstate();
    const { id } = await seedFile({ estateId, signedAt: null });

    const answer = await callRouteAs(
      contractor.id,
      { pattern: "/api/files/preview/:id", route: openPreview },
      `/api/files/preview/${await versionOf(id)}`,
    );

    expect(answer.status).toBe(404);
  });

  it("stay with the vendor when the person who uploaded them moves to another", async () => {
    const { contractor, colleague, rivalId } = await seedEstate();
    const report = await uploadFile(contractor.id);

    await db
      .update(estateMembers)
      .set({
        vendorId: rivalId,
      })
      .where(eq(estateMembers.userId, contractor.id));

    expect(await listFiles(contractor.id)).toEqual([]);
    expect(await listFiles(colleague.id)).toEqual([report]);
  });

  it("go with them once in the trash, and don't follow from the vendor they are tagged with", async () => {
    const { council, contractor, estateId } = await seedEstate();
    const report = await uploadFile(contractor.id);

    await seedFile({ estateId, name: "Fee dispute", vendor: "Example Consultants" });
    expect(await listFiles(contractor.id)).toEqual([report]);

    expect(refusalCodeOf(await mutate(contractor.id, "file.trash", { id: report }))).toBe(
      AppErrorCode.UNAUTHORIZED,
    );
    expect(await mutate(council.id, "file.trash", { id: report })).toMatchObject({ ok: true });
    expect(await listFiles(contractor.id)).toEqual([]);
    expect(await statusOfFile(contractor.id, report)).toBe(404);
  });

  it("don't say that one is a contract, who signs it or whom it is about", async () => {
    const { admin, contractor, council, estateId, vendorId } = await seedEstate();
    const contract = await seedPendingDocument(admin, estateId, ["signer@example.com"], {
      createDocumentOptions: { title: "Painting contract" },
    });
    const { fileId } = assertFound(
      await db.query.envelopeItems.findFirst({ where: eq(envelopeItems.envelopeId, contract.id) }),
      "envelope item",
    );
    const id = await openIssue(council.id, "Pick a painter");
    const hidden = await openIssue(council.id, `${SECRET} dispute`);

    await share(id, vendorId, council.id);
    await mutate(council.id, "file.update", { id: fileId, vendor: `${SECRET} Rival` });
    await mutate(council.id, "issue.addFile", { id, fileId });
    await mutate(council.id, "issue.addFile", { id: hidden, fileId });

    const file = await callFateAs(contractor.id, {
      kind: "query",
      name: "file",
      args: { id: fileId },
      select: ["name", "vendor", "envelopeId", "envelopeStatus", "signers", "issues", "activity"],
    });

    expect(file).toMatchObject({
      ok: true,
      data: {
        name: "Painting contract",
        vendor: null,
        envelopeId: null,
        envelopeStatus: null,
        signers: [],
        issues: [{ title: "Pick a painter" }],
        activity: [],
      },
    });
  });

  it("can be put on an issue only when their vendor uploaded them", async () => {
    const { council, contractor, estateId, vendorId } = await seedEstate();
    const theirs = await openIssue(contractor.id, "Weekly updates");
    const shared = await openIssue(council.id, "Lobby tiles");
    const plan = await seedFile({ estateId, name: "Floor plan", signedAt: null });
    const hidden = await seedFile({ estateId, name: "Minutes", signedAt: null });

    await share(shared, vendorId, council.id);
    await mutate(council.id, "issue.addFile", { id: shared, fileId: plan.id });

    // Theirs to see for as long as the other issue is shared, but not to keep or pass on.
    for (const fileId of [plan.id, hidden.id]) {
      const refusals = [
        await mutate(contractor.id, "issue.addFile", { id: theirs, fileId }),
        await comment(contractor.id, theirs, "Look", [fileId]),
      ];

      expect(refusals.map(refusalCodeOf)).toEqual([AppErrorCode.NOT_FOUND, AppErrorCode.NOT_FOUND]);
    }

    const report = await uploadFile(contractor.id);

    expect(await comment(contractor.id, theirs, "Week one", [report])).toMatchObject({ ok: true });
  });

  it("don't include the estate's copy of what they upload", async () => {
    const { council, contractor } = await seedEstate();
    const content = "the same bytes";
    const estates = await uploadAs(council.id, { name: `${SECRET} report`, content });
    const again = await uploadAs(council.id, { content, refuseCopy: true });

    expect(again).toMatchObject({ copyOf: { id: estates.id } });

    const theirs = await uploadAs(contractor.id, { content, refuseCopy: true });

    expect(theirs.id).toBeDefined();
    expect(await uploadAs(contractor.id, { content, refuseCopy: true })).toMatchObject({
      copyOf: { id: theirs.id },
    });
  });
});

const changeMember = async (userId: number, values: Partial<typeof estateMembers.$inferInsert>) =>
  await db.update(estateMembers).set(values).where(eq(estateMembers.userId, userId));

const memberIdOf = async (userId: number) =>
  assertFound(
    await db.query.estateMembers.findFirst({ where: eq(estateMembers.userId, userId) }),
    "member",
  ).id;

describe("a contractor", () => {
  it("always works for a vendor and is never an admin, and nobody else does", async () => {
    const { council, contractor, vendorId, estateId } = await seedEstate();
    await expect(changeMember(contractor.id, { vendorId: null })).rejects.toThrow();
    await expect(changeMember(contractor.id, { isAdmin: true })).rejects.toThrow();
    await expect(changeMember(council.id, { vendorId })).rejects.toThrow();
    await expect(
      db
        .update(estateMemberInvites)
        .set({ role: EstateMemberRole.CONTRACTOR })
        .where(
          eq(estateMemberInvites.id, (await seedInvite({ email: "new@example.com", estateId })).id),
        ),
    ).rejects.toThrow();
  });

  it("isn't made, or made anything else, in the estate's settings", async () => {
    const { admin, council, contractor, estateId } = await seedEstate();
    const setRole = async (userId: number, role: EstateMemberRole) =>
      await mutate(admin.id, "team.updateMember", {
        estateId,
        memberId: await memberIdOf(userId),
        data: { role, isAdmin: false },
      });

    expect(await setRole(council.id, EstateMemberRole.CONTRACTOR)).toMatchObject({ ok: false });
    expect(await setRole(contractor.id, EstateMemberRole.AGENT)).toMatchObject({ ok: false });
    expect(await getActiveMembership(contractor.id)).toMatchObject({
      role: EstateMemberRole.CONTRACTOR,
    });
  });

  it("keeps signing with the emailed link alone", async () => {
    const { council, contractor, estateId } = await seedEstate();
    const signerFor = async (email: string) =>
      await findSigner(db, {
        recipient: { userId: null, email, role: "SIGNER", signingStatus: "NOT_SIGNED" },
        estateId,
      });

    expect(await signerFor(contractor.email)).toEqual({ type: "LINK" });
    expect(await signerFor(council.email)).toMatchObject({ type: "ACCOUNT" });
  });

  it("keeps their vendor from being merged while they have access", async () => {
    const { admin, vendorId, rivalId } = await seedEstate();
    const other = await seedVendor(admin.id, "Another");

    for (const input of [
      { id: other, mergedId: vendorId },
      { id: rivalId, mergedId: other },
    ]) {
      await expect(mergeVendors(admin.id, input)).rejects.toThrow("have access");
    }

    await db
      .update(estateMembers)
      .set({
        endedAt: new Date(),
      })
      .where(eq(estateMembers.vendorId, vendorId));
    await mergeVendors(admin.id, { id: other, mergedId: vendorId });
  });
});
