import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { filedDocuments, teamGlobalSettings, teamMembers, teams } from "../../../db/schema/index";
import { seedFiledDocument } from "../../../db/seed/filed-documents";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { readFiledPdf } from "./read-filed-pdf.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const PDF = new TextEncoder().encode("%PDF-1.7");

beforeAll(async () => {
  testDb = await createTestDb();

  setStorageProvider({
    uploadFile: async ({ name }) => ({ key: name }),
    getFile: async () => PDF,
    deleteFile: async () => {},
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const seedEstate = async () => {
  const { user: owner, team } = await seedUser({ name: "Owner Example" });
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

  return { owner, council, teamId: team.id };
};

const listFiles = async (userId: number | null, select = ["documents.id", "documents.name"]) =>
  await callFateAs(userId, {
    kind: "query",
    name: "files",
    select,
  });

const change = async (userId: number, name: string, input: object) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: `filedDocument.${name}`,
    input,
    select: ["id", "vendor", "area", "status", "datesConfirmedBy", "endedBy"],
  });

const findStored = async (id: string) =>
  await db.query.filedDocuments.findFirst({
    where: eq(filedDocuments.id, id),
  });

const DATES = { startsOn: "2027-01-01", endsOn: "2099-12-31" };

describe("reading files", () => {
  it("shows a council member their estate's contracts, the last signed first, and no other's", async () => {
    const { council, teamId } = await seedEstate();
    const other = await seedEstate();

    await seedFiledDocument({ teamId, name: "Older", signedAt: new Date("2026-01-01") });
    await seedFiledDocument({ teamId, name: "Newer", signedAt: new Date("2026-06-01") });
    await seedFiledDocument({ teamId: other.teamId, name: "Not ours" });

    const result = await listFiles(council.id);

    expect(JSON.stringify(result)).not.toContain("Not ours");
    expect(result).toMatchObject({
      ok: true,
      data: {
        documents: {
          items: [{ node: { name: "Newer" } }, { node: { name: "Older" } }],
        },
      },
    });
  });

  it("gives days in the estate's time zone", async () => {
    const { owner, teamId } = await seedEstate();
    const team = await db.query.teams.findFirst({ where: eq(teams.id, teamId) });

    await db
      .update(teamGlobalSettings)
      .set({ documentTimezone: "Asia/Singapore" })
      .where(eq(teamGlobalSettings.id, team?.teamGlobalSettingsId ?? ""));
    await seedFiledDocument({ teamId, signedAt: new Date("2026-12-09T17:00:00Z") });

    expect(await listFiles(owner.id, ["documents.signedOn"])).toMatchObject({
      data: {
        documents: {
          items: [{ node: { signedOn: "2026-12-10" } }],
        },
      },
    });
  });

  it("refuses someone signed out, and someone whose membership ended", async () => {
    const { council, teamId } = await seedEstate();
    const { files } = await seedFiledDocument({ teamId });

    expect((await readFiledPdf(council.id, files[0].id))?.bytes).toEqual(PDF);

    await db
      .update(teamMembers)
      .set({ endedAt: new Date() })
      .where(eq(teamMembers.userId, council.id));

    expect(refusalCodeOf(await listFiles(null))).toBe(AppErrorCode.UNAUTHORIZED);
    expect(refusalCodeOf(await listFiles(council.id))).toBe(AppErrorCode.UNAUTHORIZED);
    await expect(readFiledPdf(council.id, files[0].id)).rejects.toMatchObject({
      code: AppErrorCode.UNAUTHORIZED,
    });
  });

  it("does not open another estate's PDF", async () => {
    const { teamId } = await seedEstate();
    const other = await seedEstate();
    const { files } = await seedFiledDocument({ teamId });

    expect(await readFiledPdf(other.owner.id, files[0].id)).toBeNull();
  });
});

describe("changing a file", () => {
  it("lets a council member correct it, and marks only what they changed as a person's", async () => {
    const { council, teamId } = await seedEstate();
    const { id } = await seedFiledDocument({ teamId });

    const result = await change(council.id, "update", {
      id,
      vendor: "Up and Down Example",
      area: "Lifts",
    });

    expect(result).toMatchObject({
      ok: true,
      data: { vendor: "Up and Down Example", area: "Lifts" },
    });
    expect(await findStored(id)).toMatchObject({
      name: "Lift contract",
      vendorSetBy: "PERSON",
      areaSetBy: "PERSON",
      descriptionSetBy: null,
      datesSetBy: null,
    });
  });

  it("keeps everything when nothing was changed", async () => {
    const { council, teamId } = await seedEstate();
    const { id } = await seedFiledDocument({ teamId });

    expect(await change(council.id, "update", { id })).toMatchObject({ ok: true, data: { id } });
  });

  it("uses the vendor there is, however it is typed", async () => {
    const { owner, teamId } = await seedEstate();
    const known = await seedFiledDocument({ teamId, vendor: "Up and Down Example" });
    const { id } = await seedFiledDocument({ teamId });

    await change(owner.id, "update", { id, vendor: "up and down example" });

    expect((await findStored(id))?.vendorId).toBe(known.vendorId);
  });

  it("refuses a council member the dates and ending it, and changes nothing", async () => {
    const { council, teamId } = await seedEstate();
    const { id } = await seedFiledDocument({ teamId });
    const before = await findStored(id);

    const results = [
      await change(council.id, "update", { id, name: "Taken over", dates: DATES }),
      await change(council.id, "confirmDates", { id, dates: DATES }),
      await change(council.id, "end", { id }),
    ];

    expect(results.map(refusalCodeOf)).toEqual(Array(3).fill(AppErrorCode.UNAUTHORIZED));
    expect(await findStored(id)).toEqual(before);
  });

  it("records who confirmed the dates and who ended it first", async () => {
    const { owner, teamId } = await seedEstate();
    const agent = await seedTeamMember({ teamId, role: TeamMemberRole.AGENT });
    const { id } = await seedFiledDocument({ teamId });

    expect(await change(owner.id, "confirmDates", { id, dates: DATES })).toMatchObject({
      data: { status: "ongoing", datesConfirmedBy: "Owner Example" },
    });

    await change(owner.id, "end", { id });

    expect(await change(agent.id, "end", { id })).toMatchObject({
      data: { status: "ended", endedBy: "Owner Example" },
    });
  });

  it("refuses dates in the wrong order, an unknown area, and another estate's contract", async () => {
    const { owner, teamId } = await seedEstate();
    const other = await seedEstate();
    const { id } = await seedFiledDocument({ teamId });
    const before = await findStored(id);
    const backwards = { startsOn: "2027-02-01", endsOn: "2027-01-01" };

    const results = [
      await change(owner.id, "confirmDates", { id, dates: backwards }),
      await change(owner.id, "update", { id, area: "Space travel" }),
      await change(other.owner.id, "update", { id, vendor: "Taken over" }),
      await change(other.owner.id, "confirmDates", { id, dates: DATES }),
      await change(other.owner.id, "end", { id }),
    ];

    expect(results.map(({ ok }) => ok)).toEqual(Array(5).fill(false));
    expect(await findStored(id)).toEqual(before);
  });
});
