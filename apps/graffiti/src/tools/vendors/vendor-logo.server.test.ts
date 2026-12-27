import { setImagesBinding } from "@graffiti/server/images/images.ts";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { db } from "../../../db/client";
import { avatarImages, vendors } from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { POST } from "../../../routes/api/vendors/logo";
import { callRouteAs } from "../../server/call-route-as";
import { jobs } from "../../server/jobs/client";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { createVendor, deleteVendor, updateVendor } from "./change-vendor.server";
import { mergeVendors } from "./merge-vendors.server";
import {
  findSiteToCheck,
  findVendorLogo,
  findVendorsToCheck,
  recordNoLogo,
} from "./vendor-logo.server";

const stored = new Map<string, string>();

beforeAll(async () => {
  await createTestDb();

  setStorageProvider({
    uploadFile: async ({ body }) => {
      const key = crypto.randomUUID();

      stored.set(key, new TextDecoder().decode(body));

      return { key };
    },
    getFile: async () => null,
    deleteFile: async (key) => {
      stored.delete(key);
    },
  });

  // Hands back what it's given, and refuses what it can't decode, as Cloudflare Images does.
  setImagesBinding({
    input: (stream) => {
      const transformer = {
        transform: () => transformer,
        output: async () => {
          const picture = await new Response(stream).text();

          if (picture === "not a picture") {
            throw new Error("Not an image");
          }

          return { image: () => new Blob([picture]).stream() };
        },
      };

      return transformer;
    },
  });
});

// The lookup itself is called by each test, with the site's answer.
beforeEach(() => {
  runJobsInProcess({ hold: ["internal.find-vendor-logo"] });
});

const contact = (email: string) => ({ name: "", role: "", email, phone: "" });

const add = async (userId: number, email?: string) =>
  await createVendor(userId, {
    name: `Lifts ${crypto.randomUUID()}`,
    uen: null,
    categoryIds: [],
    contacts: email === undefined ? [] : [contact(email)],
  });

const icon = (picture: string) => async () => new TextEncoder().encode(picture);

/** As the job does, with the site's answer. */
const lookUp = async (id: string, findIcon: () => Promise<Uint8Array | null>) => {
  const website = await findSiteToCheck(id);

  if (website !== null) {
    await findVendorLogo({ id, website }, findIcon);
  }
};

/** The picture a vendor has now, and nothing when it has none. */
const logoOf = async (id: string) => {
  const [row] = await db
    .select({
      key: avatarImages.key,
    })
    .from(vendors)
    .innerJoin(avatarImages, eq(avatarImages.id, vendors.logoImageId))
    .where(eq(vendors.id, id));

  return row && stored.get(row.key);
};

const postLogo = async (userId: number | null, vendorId: string, picture: string | null) => {
  const body = new FormData();

  body.set("vendorId", vendorId);

  if (picture !== null) {
    body.set("file", new File([picture], "logo.png", { type: "image/png" }));
  }

  const response = await callRouteAs(
    userId,
    { pattern: "/api/vendors/logo", route: POST },
    "/api/vendors/logo",
    {
      method: "POST",
      body,
      headers: {
        origin: "http://localhost",
      },
    },
  );

  return response.status;
};

describe("a vendor's logo from its site", () => {
  it("is looked for when a contact's email says where, and not again until that changes", async () => {
    const { startedJobs } = runJobsInProcess({ hold: ["internal.find-vendor-logo"] });
    const { user } = await seedUser();
    const id = await add(user.id, "casey@gmail.com");

    expect(startedJobs).toEqual([]);

    await updateVendor(user.id, { id, contacts: [contact("casey@lifts.com")] });
    await lookUp(id, icon("first"));
    await updateVendor(user.id, { id, contacts: [contact("robin@lifts.com")] });

    expect(startedJobs).toHaveLength(1);
    expect(await logoOf(id)).toBe("first");

    await updateVendor(user.id, { id, contacts: [contact("robin@other.com")] });
    await lookUp(id, icon("second"));

    expect(startedJobs).toHaveLength(2);
    expect(await logoOf(id)).toBe("second");
    expect([...stored.values()]).not.toContain("first");
  });

  it("never takes the place of one someone picked while the site was being read", async () => {
    const { user } = await seedUser();
    const id = await add(user.id, "casey@lifts.com");

    await lookUp(id, async () => {
      expect(await postLogo(user.id, id, "picked")).toBe(200);

      return new TextEncoder().encode("found");
    });

    expect(await logoOf(id)).toBe("picked");
    expect([...stored.values()]).not.toContain("found");
  });

  it("is never the old site's once a newer one was found while that was being read", async () => {
    const { user } = await seedUser();
    const id = await add(user.id, "casey@old-lifts.com");

    await lookUp(id, async () => {
      await updateVendor(user.id, { id, contacts: [contact("casey@new-lifts.com")] });
      await lookUp(id, icon("new site"));

      return new TextEncoder().encode("old site");
    });

    expect(await logoOf(id)).toBe("new site");
    expect([...stored.values()]).not.toContain("old site");
  });

  it("is still looked for on a new site when the old one gave up, and kept when a second try of its own does", async () => {
    const { user } = await seedUser();
    const id = await add(user.id, "casey@old-lifts.com");

    await updateVendor(user.id, { id, contacts: [contact("casey@new-lifts.com")] });
    await recordNoLogo({ id, website: "old-lifts.com" });
    expect(await findSiteToCheck(id)).toBe("new-lifts.com");

    await lookUp(id, icon("new site"));
    await recordNoLogo({ id, website: "new-lifts.com" });
    expect(await logoOf(id)).toBe("new site");
  });

  it("is looked for once a day for vendors nobody looked at, until a site has answered or given up", async () => {
    const { user } = await seedUser();
    const [found, gone, shared] = [
      await add(user.id, "a@found.com"),
      await add(user.id, "a@gone.com"),
      await add(user.id, "a@gmail.com"),
    ];

    const waiting = await findVendorsToCheck(100);

    expect(waiting).toEqual(expect.arrayContaining([found, gone]));
    expect(waiting).not.toContain(shared);

    await lookUp(found, async () => null);
    await recordNoLogo({ id: gone, website: "gone.com" });

    const left = await findVendorsToCheck(100);

    expect(left).not.toContain(found);
    expect(left).not.toContain(gone);
  });
});

describe("the job that finds logos", () => {
  it("reads only the sites there are to look at, and gives up on one that doesn't answer", async () => {
    const { user } = await seedUser();
    const [found, gone, chosen] = [
      await add(user.id, "a@job-found.com"),
      await add(user.id, "a@job-gone.com"),
      await add(user.id, "a@job-chosen.com"),
    ];
    const asked: Array<string> = [];

    await postLogo(user.id, chosen, "picked");
    vi.stubGlobal("fetch", async (url: string) => {
      asked.push(new URL(url).hostname);

      if (new URL(url).hostname !== "job-found.com") {
        throw new TypeError("Nothing is there");
      }

      return new Response(url.endsWith("/favicon.ico") ? JPEG : "");
    });
    runJobsInProcess();

    for (const vendorId of [found, gone, chosen]) {
      await jobs.triggerJob({
        name: "internal.find-vendor-logo",
        payload: {
          vendorId,
        },
      });
    }

    expect(new Set(asked)).toEqual(new Set(["job-found.com", "job-gone.com", "www.job-gone.com"]));
    expect(await logoOf(found)).toBeDefined();
    expect(await findSiteToCheck(gone)).toBeNull();
    expect(await logoOf(chosen)).toBe("picked");
  });
});

/** Enough of one to be taken for a picture. */
const JPEG = new Uint8Array(64).fill(0xff, 0, 3).fill(0xd8, 1, 2);

describe("a vendor's logo picked by hand", () => {
  it("stays removed once someone removes it", async () => {
    const { user } = await seedUser();
    const id = await add(user.id, "casey@lifts.com");

    await lookUp(id, icon("wrong company"));
    expect(await postLogo(user.id, id, null)).toBe(200);
    await updateVendor(user.id, { id, contacts: [contact("casey@other.com")] });
    await lookUp(id, icon("again"));

    expect(await logoOf(id)).toBeUndefined();
    expect([...stored.values()]).not.toContain("wrong company");
  });

  it("is refused from another estate, from someone signed out, and when it isn't a picture", async () => {
    const { user, team } = await seedUser();
    const { user: outsider } = await seedUser();
    const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
    const id = await add(user.id);

    expect(await postLogo(council.id, id, "kept")).toBe(200);
    expect(await postLogo(outsider.id, id, "theirs")).toBe(404);
    expect(await postLogo(null, id, "theirs")).toBe(401);
    expect(await postLogo(user.id, id, "not a picture")).toBe(400);
    expect(await postLogo(user.id, id, "x".repeat(1024 * 1024 + 1))).toBe(400);
    expect(await logoOf(id)).toBe("kept");
    expect([...stored.values()]).not.toContain("theirs");
  });
});

describe("a logo when its vendor goes", () => {
  it("moves in a merge to one that has none, and otherwise is deleted", async () => {
    const { user } = await seedUser();
    const [plain, picked, other] = [await add(user.id), await add(user.id), await add(user.id)];

    await postLogo(user.id, picked, "picked logo");
    await postLogo(user.id, other, "other logo");

    await mergeVendors(user.id, { id: plain, mergedId: picked });
    expect(await logoOf(plain)).toBe("picked logo");

    await mergeVendors(user.id, { id: plain, mergedId: other });
    expect(await logoOf(plain)).toBe("picked logo");
    expect([...stored.values()]).not.toContain("other logo");
  });

  it("is deleted with one made by mistake", async () => {
    const { user } = await seedUser();
    const id = await add(user.id);

    await postLogo(user.id, id, "mistake");
    await deleteVendor(user.id, id);

    expect([...stored.values()]).not.toContain("mistake");
  });
});
