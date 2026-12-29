import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import { estateMembers, issueFollowers, issues } from "../../../db/schema/index";
import { seedFile } from "../../../db/seed/files";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { createVendor } from "../vendors/change-vendor.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const seedJob = async () => {
  const { user: admin, team } = await seedUser({ name: "Admin Example" });
  const estateId = team.id;
  const addVendor = async (name: string) => {
    const vendorId = await createVendor(admin.id, {
      name,
      uen: null,
      categoryIds: [],
      contacts: [],
    });

    return {
      vendorId,
      person: await seedTeamMember({ estateId, role: EstateMemberRole.CONTRACTOR, vendorId }),
    };
  };
  const [consultants, painters, others] = [
    await addVendor("Example Consultants"),
    await addVendor("Example Painters"),
    await addVendor("Example Lifts"),
  ];
  const council = await seedTeamMember({ estateId, role: EstateMemberRole.COUNCIL });
  const projectId = await create(council.id, "project.create", {
    name: "Repainting",
    vendorIds: [consultants.vendorId, painters.vendorId],
  });

  return { estateId, admin, council, consultants, painters, others, projectId };
};

const mutate = async (userId: number, name: string, input: unknown) =>
  await callFateAs(userId, { kind: "mutation", name, input, select: ["id"] });

const create = async (userId: number, name: string, input: unknown) => {
  const result = await mutate(userId, name, input);

  expect(result).toMatchObject({ ok: true });

  return z.object({ id: z.string() }).parse(result.ok ? result.data : null).id;
};

const openIssue = async (userId: number, title: string, projectId: string | null = null) => {
  const id = await create(userId, "issue.create", { title });

  if (projectId) {
    const { id: staffId } = await findStaff(id);

    await create(staffId, "issue.setProject", { id, projectId });
  }

  return id;
};

const findStaff = async (issueId: string) => {
  const [staff] = await db
    .select({ id: estateMembers.userId })
    .from(issues)
    .innerJoin(
      estateMembers,
      and(eq(estateMembers.estateId, issues.estateId), eq(estateMembers.isAdmin, true)),
    )
    .where(eq(issues.id, issueId));

  return staff;
};

const sees = async (userId: number, id: string) => {
  const result = await callFateAs(userId, {
    kind: "byId",
    type: "Issue",
    ids: [id],
    select: ["id"],
  });

  return result.ok && JSON.stringify(result.data).includes(id);
};

describe("who sees an issue in a project", () => {
  it("is everyone from its vendors, and nobody from another", async () => {
    const { council, consultants, painters, others, projectId } = await seedJob();
    const inside = await openIssue(council.id, "Weekly updates", projectId);
    const outside = await openIssue(council.id, "Dispute");

    for (const { person } of [consultants, painters]) {
      expect(await sees(person.id, inside)).toBe(true);
      expect(await sees(person.id, outside)).toBe(false);
    }

    expect(await sees(others.person.id, inside)).toBe(false);
  });

  it("ends when it comes out, but not for whoever opened it or has it shared with them", async () => {
    const { council, consultants, painters, others, projectId } = await seedJob();
    const id = await openIssue(painters.person.id, "Peeling paint", projectId);

    await create(council.id, "issue.share", { id, vendorId: others.vendorId });
    await create(council.id, "issue.setProject", { id, projectId: null });

    expect(await sees(consultants.person.id, id)).toBe(false);
    expect(await sees(painters.person.id, id)).toBe(true);
    expect(await sees(others.person.id, id)).toBe(true);
  });

  it("follows the vendors on it, earlier issues included", async () => {
    const { council, consultants, painters, others, projectId } = await seedJob();
    const id = await openIssue(council.id, "Weekly updates", projectId);

    await create(council.id, "project.update", {
      id: projectId,
      addVendorIds: [others.vendorId],
      removeVendorIds: [painters.vendorId],
    });

    expect(await sees(others.person.id, id)).toBe(true);
    expect(await sees(consultants.person.id, id)).toBe(true);
    expect(await sees(painters.person.id, id)).toBe(false);
  });

  it("stays the same when it's closed, which only stops more going in", async () => {
    const { council, painters, projectId } = await seedJob();
    const id = await openIssue(council.id, "Weekly updates", projectId);
    const later = await openIssue(council.id, "Touch-ups");

    await create(council.id, "project.update", { id: projectId, isClosed: true });

    expect(await sees(painters.person.id, id)).toBe(true);
    expect(
      refusalCodeOf(await mutate(council.id, "issue.setProject", { id: later, projectId })),
    ).toBe("INVALID_REQUEST");
  });
});

it("tells the vendors on it who else reads an issue, and who each other works for", async () => {
  const { council, consultants, painters, others, projectId } = await seedJob();
  const id = await create(council.id, "issue.create", { title: "Weekly updates", projectId });

  await create(council.id, "issue.addVendor", { id, vendor: "Example Lifts" });
  await create(painters.person.id, "issue.comment", { id, text: "Block A done", fileIds: [] });

  const read = async (userId: number) =>
    JSON.stringify(
      await callFateAs(userId, {
        kind: "byId",
        type: "Issue",
        ids: [id],
        select: ["sharedWith", "projectId", "vendors", "activity"],
      }),
    );
  const seen = await read(consultants.person.id);

  expect(seen).toContain('"byVendor":"Example Painters"');
  expect(seen).toContain(consultants.vendorId);
  expect(seen).toContain(painters.vendorId);
  // Only named on it.
  expect(seen).not.toContain(others.vendorId);

  await create(council.id, "project.update", {
    id: projectId,
    removeVendorIds: [painters.vendorId],
  });
  expect(await read(consultants.person.id)).not.toContain("Example Painters");
});

it("hands on an open issue whose owner stops seeing it, and drops their follow", async () => {
  const { council, consultants, painters, projectId } = await seedJob();
  const id = await openIssue(council.id, "Weekly updates", projectId);

  await create(council.id, "issue.update", { id, ownerId: painters.person.id });
  await create(consultants.person.id, "issue.follow", { id, isFollowing: true });
  await create(council.id, "issue.setProject", { id, projectId: null });

  const issue = await db.query.issues.findFirst({ where: eq(issues.id, id) });
  const followers = await db
    .select({ userId: issueFollowers.userId })
    .from(issueFollowers)
    .where(eq(issueFollowers.issueId, id));

  expect(issue?.ownerId).not.toBe(painters.person.id);
  expect(followers).toEqual([{ userId: council.id }]);
});

it("takes a vendor off when its access ends, and leaves it off once it's hired again", async () => {
  const { admin, council, painters, projectId } = await seedJob();
  const id = await openIssue(council.id, "Weekly updates", projectId);

  await create(admin.id, "vendor.endAccess", { id: painters.vendorId });

  const again = await seedTeamMember({
    estateId: (await db.query.issues.findFirst({ where: eq(issues.id, id) }))!.estateId,
    role: EstateMemberRole.CONTRACTOR,
    vendorId: painters.vendorId,
  });

  expect(await sees(again.id, id)).toBe(false);
});

it("shows a vendor only the projects it's on, and lets it open an issue only in those", async () => {
  const { estateId, council, consultants, painters, others, projectId } = await seedJob();
  const shared = await openIssue(council.id, "Weekly updates", projectId);

  await create(council.id, "issue.share", { id: shared, vendorId: others.vendorId });

  const read = async (userId: number) =>
    JSON.stringify([
      await callFateAs(userId, {
        kind: "byId",
        type: "IssuesPage",
        ids: [String(estateId)],
        select: ["projects"],
      }),
      await callFateAs(userId, {
        kind: "byId",
        type: "Issue",
        ids: [shared],
        select: ["projectId"],
      }),
    ]);

  expect(await read(consultants.person.id)).toContain("Example Painters");
  // They see one of its issues, but not that it's in a project.
  expect(await read(others.person.id)).not.toContain(projectId);
  expect(
    refusalCodeOf(await mutate(others.person.id, "issue.create", { title: "Mine", projectId })),
  ).toBe("NOT_FOUND");

  const inside = await create(painters.person.id, "issue.create", { title: "Damp", projectId });
  const outside = await create(painters.person.id, "issue.create", { title: "A concern" });

  expect(await sees(consultants.person.id, inside)).toBe(true);
  expect(await sees(consultants.person.id, outside)).toBe(false);

  await create(council.id, "project.update", {
    id: projectId,
    removeVendorIds: [painters.vendorId],
  });
  expect(await sees(painters.person.id, inside)).toBe(true);
  expect(await read(painters.person.id)).not.toContain(projectId);
  expect(
    refusalCodeOf(await mutate(painters.person.id, "issue.create", { title: "Late", projectId })),
  ).toBe("NOT_FOUND");
});

it("names a file's project only to whoever may see it", async () => {
  const { estateId, council, consultants, others, projectId } = await seedJob();
  const issueId = await openIssue(council.id, "Weekly updates", projectId);
  const { id: fileId } = await seedFile({ estateId, name: "Colour plan" });

  await create(council.id, "issue.addFile", { id: issueId, fileId });
  await create(council.id, "issue.share", { id: issueId, vendorId: others.vendorId });

  const read = async (userId: number) =>
    JSON.stringify(
      await callFateAs(userId, {
        kind: "query",
        name: "file",
        args: { id: fileId },
        select: ["issues"],
      }),
    );

  expect(await read(council.id)).toContain("Repainting");
  expect(await read(consultants.person.id)).toContain("Repainting");

  const theirs = await read(others.person.id);

  expect(theirs).toContain("Weekly updates");
  expect(theirs).not.toContain("Repainting");
  expect(theirs).not.toContain(projectId);
});

it("is changed by staff alone, with an issue and project of their own estate", async () => {
  const { council, painters, projectId } = await seedJob();
  const elsewhere = await seedJob();
  const id = await openIssue(council.id, "Dispute");

  for (const [name, input] of [
    ["project.create", { name: "Mine", vendorIds: [] }],
    ["project.update", { id: projectId, name: "Mine" }],
    ["project.update", { id: projectId, addVendorIds: [painters.vendorId] }],
    ["issue.setProject", { id, projectId }],
  ] as const) {
    expect(refusalCodeOf(await mutate(painters.person.id, name, input))).toBe("UNAUTHORIZED");
  }

  expect(
    refusalCodeOf(
      await mutate(council.id, "issue.setProject", { id, projectId: elsewhere.projectId }),
    ),
  ).toBe("NOT_FOUND");
  expect(
    refusalCodeOf(
      await mutate(council.id, "project.update", {
        id: projectId,
        addVendorIds: [elsewhere.painters.vendorId],
      }),
    ),
  ).toBe("INVALID_REQUEST");
  expect(await sees(painters.person.id, id)).toBe(false);
});

const readPage = async (userId: number) => {
  const result = await callFateAs(userId, {
    kind: "query",
    name: "vendors",
    select: ["projects", "contractorVendorIds"],
  });

  return ZVendorsPage.parse(result.ok ? result.data : null);
};

describe("a vendor's page", () => {
  it("counts what its people will see once it's on a project", async () => {
    const { admin, council, projectId } = await seedJob();
    const gardeners = await createVendor(admin.id, {
      name: "Example Gardeners",
      uen: null,
      categoryIds: [],
      contacts: [],
    });

    await openIssue(council.id, "Weekly updates", projectId);
    expect((await readPage(council.id)).contractorVendorIds).not.toContain(gardeners);
    await create(admin.id, "vendor.invite", {
      id: gardeners,
      emails: [seedTestEmail()],
    });
    await create(council.id, "project.update", { id: projectId, addVendorIds: [gardeners] });

    const { projects, contractorVendorIds } = await readPage(council.id);

    expect(contractorVendorIds).toContain(gardeners);
    expect(projects).toMatchObject([{ id: projectId, issueCount: 1 }]);
    expect(projects[0].vendorIds).toContain(gardeners);
  });
});

const ZVendorsPage = z.object({
  projects: z.array(
    z.object({ id: z.string(), issueCount: z.number(), vendorIds: z.array(z.string()) }),
  ),
  contractorVendorIds: z.array(z.string()),
});
