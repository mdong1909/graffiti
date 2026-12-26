import {
  FileCategoryStatus,
  FiledValueSetBy,
  SigningStatus,
  TeamMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { categories, fileCategories, files, recipients } from "../../../db/schema/index";
import { seedDraftDocument, seedPendingDocument } from "../../../db/seed/documents";
import { seedFile } from "../../../db/seed/files";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { getActiveMembership } from "../../server/team/get-active-team";
import { addSignedVersion, insertUploadedFile, replaceUploadedFile } from "./add-file.server";
import { findFiles } from "./find-files.server";
import { matchesWords } from "./matches-words";
import { rankFiles } from "./rank-files";
import { searchFiles } from "./search-files.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const NOW = new Date("2026-12-25T04:00:00Z");

const NO_PARTS = { previewKey: null, sampleKey: null };

const addFile = async (teamId: number, userId: number, name: string, text: string | null) => {
  const id = await db.transaction(
    async (tx) =>
      await insertUploadedFile(tx, {
        ...NO_PARTS,
        teamId,
        uploadedById: userId,
        name,
        storageKey: `${name}.pdf`,
        text,
      }),
  );

  return { id };
};

const search = async (userId: number, words: string) =>
  await searchFiles({ membership: await getActiveMembership(userId), words, now: NOW });

const searchNames = async (userId: number, words: string) =>
  (await search(userId, words)).files.map(({ name }) => name).sort();

const searchAs = async (userId: number | null) =>
  await callFateAs(userId, {
    kind: "query",
    name: "fileSearch",
    args: { query: "lease" },
    select: ["total"],
  });

describe("searchFiles", () => {
  it("finds a file for every role by its vendor, status, date and signer", async () => {
    const { user: owner, team } = await seedUser();
    const { user: signer } = await seedUser();

    await seedFile({ teamId: team.id, name: "Lifts", vendor: "Up Example", endsOn: "2099-12-31" });
    await seedPendingDocument(owner, team.id, [signer], {
      createDocumentOptions: { title: "Repainting" },
    });

    for (const role of [TeamMemberRole.AGENT, TeamMemberRole.COUNCIL]) {
      const { id } = await seedTeamMember({ teamId: team.id, role });

      expect(await searchNames(id, "up example")).toEqual(["Lifts"]);
      expect(await searchNames(id, "ongoing 2099")).toEqual(["Lifts"]);
      expect(await searchNames(id, "Dec 31, 2099")).toEqual(["Lifts"]);
      expect(await searchNames(id, "waiting")).toEqual(["Repainting"]);
      expect(await searchNames(id, signer.email)).toEqual(["Repainting"]);
    }
  });

  it("matches and ranks files as the page does by their details, for a manager and for others", async () => {
    const { user: owner, team } = await seedUser({ name: "Uploader Placeholder" });
    const { user: signer } = await seedUser({ name: "Signer Placeholder" });
    const { user: ender } = await seedUser({ name: "Ender Placeholder" });
    const { user: confirmer } = await seedUser({ name: "Confirmer Placeholder" });
    const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });
    const garden = await seedFile({ teamId: team.id, name: "Garden", endsOn: "2099-12-31" });

    await db
      .update(files)
      .set({
        description: "Placeholder for the hedges",
        endedAt: NOW,
        endedById: ender.id,
        datesConfirmedAt: NOW,
        datesConfirmedById: confirmer.id,
      })
      .where(eq(files.id, garden.id));

    const [ponds, barriers] = await db
      .insert(categories)
      .values([
        {
          teamId: team.id,
          name: "Ponds",
          description: "",
        },
        {
          teamId: team.id,
          name: "Barriers",
          description: "",
        },
      ])
      .returning();

    await db.insert(fileCategories).values([
      {
        fileId: garden.id,
        categoryId: ponds.id,
        status: FileCategoryStatus.APPLIED,
        setBy: FiledValueSetBy.PERSON,
      },
      {
        fileId: garden.id,
        categoryId: barriers.id,
        status: FileCategoryStatus.UNSURE,
        setBy: FiledValueSetBy.AI,
      },
    ]);
    await seedFile({ teamId: team.id, name: "Placeholder", vendor: "Hedge Example" });

    // Everyone has signed, and the signed PDF is still being made.
    const walls = await seedPendingDocument(owner, team.id, [signer], {
      createDocumentOptions: { title: "Garden walls" },
    });

    await db
      .update(recipients)
      .set({
        signingStatus: SigningStatus.SIGNED,
      })
      .where(eq(recipients.envelopeId, walls.id));
    await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Old garden" },
    });

    const shown = await findFiles({
      teamId: team.id,
      viewer: {
        id: owner.id,
        canManage: true,
        canSend: true,
        canSeeIssues: true,
      },
      now: NOW,
    });

    for (const [words, count] of [
      ["garden", 3],
      ["placeholder", 4],
      ["hedge", 2],
      ["ender", 1],
      ["confirmer", 1],
      ["signer", 1],
      ["ponds ended", 1],
      ["barriers", 0],
      ["dec 2099", 1],
      ["signed", 1],
      ["waiting", 1],
      ["draft", 1],
    ] as const) {
      const expected = rankFiles(
        shown.filter((file) => matchesWords(file, words)),
        words,
      ).map(({ id }) => id);

      expect(expected, words).toHaveLength(count);
      expect((await search(owner.id, words)).ids, words).toEqual(expected);
      expect((await search(member.id, words)).ids, words).toEqual(expected);
    }
  });

  it("never finds another estate's files, or one in the trash even for whoever put it there", async () => {
    const { user, team } = await seedUser();
    const { team: otherTeam } = await seedUser();

    await seedFile({ teamId: team.id, name: "Garden kept" });
    await seedFile({ teamId: otherTeam.id, name: "Garden elsewhere" });

    const trashed = await seedFile({ teamId: team.id, name: "Garden trashed", signedAt: null });

    await db
      .update(files)
      .set({
        deletedAt: NOW,
        deletedById: user.id,
      })
      .where(eq(files.id, trashed.id));

    expect(await searchNames(user.id, "garden")).toEqual(["Garden kept"]);
  });

  it("opens the file, whatever its request came to", async () => {
    const { user: owner, team } = await seedUser();
    const file = await seedFile({
      teamId: team.id,
      name: "Lease signed",
      createdAt: new Date("2026-01-01"),
    });
    const draft = await seedDraftDocument(owner, team.id, [], {
      createDocumentOptions: { title: "Lease draft" },
    });
    const { files: found } = await search(owner.id, "lease");

    expect(found.map(({ name, href, status }) => [name, href, status?.label])).toEqual([
      ["Lease draft", `/files?file=${draft.envelopeItems[0].fileId}`, "Draft"],
      ["Lease signed", `/files?file=${file.id}`, "Ongoing"],
    ]);
  });

  it("gives away no signing link", async () => {
    const { user: owner, team } = await seedUser();
    const { user: signer } = await seedUser();
    const { recipients } = await seedPendingDocument(owner, team.id, [signer], {
      createDocumentOptions: { title: "Supplier contract" },
    });
    const answer = JSON.stringify(await search(owner.id, "supplier"));

    expect(recipients).toHaveLength(1);
    expect(answer).toContain("Supplier contract");
    expect(answer).not.toContain(recipients[0].token);
  });

  it("finds the words in a PDF's newest upload, however they are mixed with its details", async () => {
    const { user, team } = await seedUser();
    const { user: stranger } = await seedUser();
    const { id } = await addFile(
      team.id,
      user.id,
      "Minutes",
      "The pump room's gate was repainted.",
    );

    await addFile(team.id, user.id, "Empty", null);

    expect(await searchNames(user.id, "repaint")).toEqual(["Minutes"]);
    expect(await searchNames(user.id, "MINUTES gate")).toEqual(["Minutes"]);
    expect(await searchNames(user.id, "gate barrier")).toEqual([]);
    expect(await searchNames(user.id, "gate pump repaint")).toEqual(["Minutes"]);
    expect(await searchNames(stranger.id, "repainted")).toEqual([]);

    await db.transaction(
      async (tx) =>
        await replaceUploadedFile(tx, {
          fileId: id,
          userId: user.id,
          upload: { ...NO_PARTS, storageKey: "newer.pdf", text: "The barrier was oiled." },
        }),
    );

    expect(await searchNames(user.id, "repainted")).toEqual([]);
    expect(await searchNames(user.id, "barrier")).toEqual(["Minutes"]);
  });

  it("needs every word in the same file", async () => {
    const { user, team } = await seedUser();

    await addFile(team.id, user.id, "Older minutes", "The gate was repainted.");
    await addFile(team.id, user.id, "Newer minutes", "The barrier was repainted.");

    expect(await searchNames(user.id, "gate repainted")).toEqual(["Older minutes"]);
    expect(await searchNames(user.id, "barrier repainted")).toEqual(["Newer minutes"]);
    expect(await searchNames(user.id, "gate barrier")).toEqual([]);
  });

  it("still finds a signed PDF by the words it was uploaded with", async () => {
    const { user, team } = await seedUser();
    const { id } = await addFile(team.id, user.id, "Lease", "The tenant waters the orchids.");

    await db.transaction(
      async (tx) =>
        await addSignedVersion(tx, {
          fileId: id,
          storageKey: "signed.pdf",
          contentPageCount: 1,
          signedAt: NOW,
          vendorName: null,
        }),
    );

    expect(await searchNames(user.id, "orchids")).toEqual(["Lease"]);
  });

  it("reads what was typed as words and never as a search's own signs", async () => {
    const { user, team } = await seedUser();

    await addFile(team.id, user.id, "Minutes", "The gate was repainted.");

    for (const words of [
      "gate|nothing",
      "!nothing",
      "'",
      String.raw`\\`,
      "gate' | 'x",
      "(",
      ":*",
      "&",
    ]) {
      expect(await searchNames(user.id, words), words).toEqual([]);
    }
  });

  it("puts a file named for the words above newer ones that only mention them", async () => {
    const { user, team } = await seedUser();

    await seedFile({ teamId: team.id, name: "Lift", createdAt: new Date("2026-01-01") });

    for (let copy = 1; copy <= 9; copy += 1) {
      await addFile(team.id, user.id, `Minutes ${copy}`, "The lift was serviced.");
    }

    const { total, files: found } = await search(user.id, "lift");

    expect(total).toBe(10);
    expect(found[0].name).toBe("Lift");
  });

  it("shows 8, the newest first when they match equally, and counts the rest", async () => {
    const { user, team } = await seedUser();

    for (let day = 1; day <= 9; day += 1) {
      await seedFile({
        teamId: team.id,
        name: `Minutes ${day}`,
        createdAt: new Date(Date.UTC(2026, 0, day)),
      });
    }

    const { total, files: found } = await search(user.id, "minutes");

    expect(total).toBe(9);
    expect(found).toHaveLength(8);
    expect(found[0].name).toBe("Minutes 9");
  });

  it("refuses someone who belongs to no estate, or is signed out", async () => {
    const { user } = await seedUser();
    await expect(search(0, "lease")).rejects.toThrow("Not authorized");
    expect(refusalCodeOf(await searchAs(null))).toBe("UNAUTHORIZED");
    expect(await searchAs(user.id)).toMatchObject({ ok: true, data: { total: 0 } });
  });
});
