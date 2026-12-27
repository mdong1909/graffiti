import { setImagesBinding } from "@graffiti/server/images/images.ts";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { desc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { files, fileVersions, estateMembers } from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import {
  addSignedVersion,
  addUploadedPdf,
  addUploadedPhoto,
  insertUploadedFile,
} from "./add-file.server";
import { MAX_PREVIEW_BYTES } from "./preview";
import { getTilePictureKey } from "./preview.server";
import { readFilePreview, readFileVersion } from "./read-file.server";
import { emptyTrash } from "./trash.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const stored = new Map<string, Uint8Array>();

/** What the image service was asked for. */
const transforms: Array<unknown> = [];

/** What else happens just before something is stored. */
let beforeStoring: (key: string) => Promise<void> = async () => {};

const PICTURE = "a picture";
const REDRAWN = new TextEncoder().encode("drawn again");

beforeAll(async () => {
  testDb = await createTestDb();

  setStorageProvider({
    uploadFile: async ({ name, body, key = `${crypto.randomUUID()}/${name}` }) => {
      await beforeStoring(key);
      stored.set(key, new Uint8Array(body));

      return { key };
    },
    getFile: async (key) => stored.get(key) ?? null,
    deleteFile: async (key) => {
      stored.delete(key);
    },
  });

  // Refuses what it can't decode, as Cloudflare Images does.
  setImagesBinding({
    input: (stream) => {
      const transformer = {
        transform: (transform: unknown) => {
          transforms.push(transform);

          return transformer;
        },
        output: async () => {
          if ((await new Response(stream).text()) !== PICTURE) {
            throw new Error("Not an image");
          }

          return { image: () => new Blob([REDRAWN]).stream() };
        },
      };

      return transformer;
    },
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const upload = async (userId: number, preview: string | null = PICTURE) => {
  const { id } = await addUploadedPdf(userId, {
    name: "Minutes.pdf",
    bytes: new TextEncoder().encode("%PDF-1.7"),
    preview: preview === null ? null : new File([preview], "preview.jpg"),
    sample: null,
  });

  return { id, version: await findNewestVersion(id) };
};

const findNewestVersion = async (fileId: string) => {
  const [version] = await db
    .select()
    .from(fileVersions)
    .where(eq(fileVersions.fileId, fileId))
    .orderBy(desc(fileVersions.createdAt))
    .limit(1);

  return version;
};

const putInTrash = async (id: string, userId: number, deletedAt: Date) => {
  await db
    .update(files)
    .set({
      deletedAt,
      deletedById: userId,
    })
    .where(eq(files.id, id));
};

describe("addUploadedPdf", () => {
  it("keeps the picture as the server drew it again, never the bytes that were sent", async () => {
    const { user } = await seedUser();
    const { version } = await upload(user.id);

    expect(await readFilePreview(user.id, version.id)).toEqual(REDRAWN);
  });

  it("still adds the PDF when what came with it isn't a picture, is too large or is missing", async () => {
    const { user } = await seedUser();

    for (const preview of ["<script>", "x".repeat(MAX_PREVIEW_BYTES + 1), null]) {
      const { version } = await upload(user.id, preview);

      expect(version.previewKey).toBeNull();
      expect(stored.has(version.storageKey)).toBe(true);
      expect(await readFilePreview(user.id, version.id)).toBeNull();
    }
  });
});

describe("addUploadedPhoto", () => {
  it("keeps only the photo the server drew again, an iPhone's as a JPEG", async () => {
    const { user } = await seedUser();
    const { id } = await addUploadedPhoto(user.id, {
      name: "IMG_0412.HEIC",
      bytes: new TextEncoder().encode(PICTURE),
      type: "image/heic",
    });
    const version = await findNewestVersion(id);

    expect(await readFileVersion(user.id, version.id)).toEqual({
      name: "IMG_0412",
      contentType: "image/jpeg",
      bytes: REDRAWN,
    });
    expect([...stored.values()].map((bytes) => new TextDecoder().decode(bytes))).not.toContain(
      PICTURE,
    );
  });

  it("refuses one that can't be drawn, and stores nothing", async () => {
    const { user, team } = await seedUser();
    const storedBefore = stored.size;

    await expect(
      addUploadedPhoto(user.id, {
        name: "photo.jpg",
        bytes: new TextEncoder().encode("\u00FF\u00D8\u00FF<script>"),
        type: "image/jpeg",
      }),
    ).rejects.toMatchObject({ statusCode: 422 });

    expect(stored.size).toBe(storedBefore);
    expect(await db.query.files.findMany({ where: eq(files.estateId, team.id) })).toEqual([]);
  });
});

describe("addSignedVersion", () => {
  it("gives the signed PDF the picture of the upload it came from", async () => {
    const { user } = await seedUser();
    const { id, version } = await upload(user.id);

    await db.transaction(async (tx) => {
      await addSignedVersion(tx, {
        fileId: id,
        storageKey: "sealed.pdf",
        contentPageCount: 1,
        signedAt: new Date(),
        vendorName: null,
      });
    });

    const signed = await db.query.fileVersions.findFirst({
      where: eq(fileVersions.storageKey, "sealed.pdf"),
    });

    expect(version.previewKey).not.toBeNull();
    expect(signed?.previewKey).toBe(version.previewKey);
  });
});

describe("readFilePreview", () => {
  it("opens for a council member, but not for another estate or once the file is in the trash", async () => {
    const { user: owner, team } = await seedUser();
    const { user: stranger } = await seedUser();
    const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
    const { id, version } = await upload(owner.id);

    expect(await readFilePreview(council.id, version.id)).toEqual(REDRAWN);
    expect(await readFilePreview(stranger.id, version.id)).toBeNull();

    await putInTrash(id, owner.id, new Date());

    expect(await readFilePreview(owner.id, version.id)).toBeNull();
  });

  it("refuses someone whose membership ended", async () => {
    const { user: owner, team } = await seedUser();
    const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
    const { version } = await upload(owner.id);

    await db
      .update(estateMembers)
      .set({
        endedAt: new Date(),
      })
      .where(eq(estateMembers.userId, council.id));

    await expect(readFilePreview(council.id, version.id)).rejects.toMatchObject({
      code: AppErrorCode.UNAUTHORIZED,
    });
  });
});

const readTile = async (userId: number, versionId: string) =>
  await readFilePreview(userId, versionId, { isForTile: true });

/** An upload whose picture, as it's stored, the image service can open. */
const uploadDrawn = async (userId: number) => {
  const added = await upload(userId);
  const previewKey = added.version.previewKey ?? "";

  stored.set(previewKey, new TextEncoder().encode(PICTURE));
  transforms.length = 0;

  return { ...added, previewKey, tileKey: getTilePictureKey(previewKey) };
};

describe("readFilePreview for a tile", () => {
  it("cuts the top of a page once, and keeps it", async () => {
    const { user } = await seedUser();
    const { version, tileKey } = await uploadDrawn(user.id);

    expect(await readTile(user.id, version.id)).toEqual(REDRAWN);
    expect(await readTile(user.id, version.id)).toEqual(REDRAWN);
    expect(stored.get(tileKey)).toEqual(REDRAWN);
    expect(transforms).toEqual([{ width: 640, height: 231, fit: "cover", gravity: "top" }]);
  });

  it("cuts the middle of a photo", async () => {
    const { user } = await seedUser();
    const { id, version } = await uploadDrawn(user.id);

    await db
      .update(files)
      .set({
        contentType: "image/jpeg",
      })
      .where(eq(files.id, id));

    await readTile(user.id, version.id);

    expect(transforms).toEqual([{ width: 640, height: 183, fit: "cover", gravity: undefined }]);
  });

  it("is the whole picture when it can't be cut", async () => {
    const { user } = await seedUser();
    const { version, previewKey, tileKey } = await uploadDrawn(user.id);
    const whole = new TextEncoder().encode("not a picture");

    stored.set(previewKey, whole);

    expect(await readTile(user.id, version.id)).toEqual(whole);
    expect(stored.has(tileKey)).toBe(false);
  });

  it("leaves none behind when the file is deleted for good while it's cut", async () => {
    const { user } = await seedUser();
    const { id, version, tileKey } = await uploadDrawn(user.id);

    beforeStoring = async (key) => {
      if (key === tileKey) {
        await putInTrash(id, user.id, new Date("2026-01-01T00:00:00Z"));
        await emptyTrash(new Date("2026-02-01T00:00:00Z"), 50);
      }
    };

    await readTile(user.id, version.id);
    beforeStoring = async () => {};

    expect(transforms).toHaveLength(1);
    expect(stored.has(tileKey)).toBe(false);
  });

  it("opens for nobody the whole picture doesn't, even once it's kept", async () => {
    const { user: owner, team } = await seedUser();
    const { user: stranger } = await seedUser();
    const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
    const { id, version } = await uploadDrawn(owner.id);

    expect(await readTile(council.id, version.id)).toEqual(REDRAWN);
    expect(await readTile(stranger.id, version.id)).toBeNull();
    expect(await readTile(owner.id, "file_version_nothing")).toBeNull();

    await putInTrash(id, owner.id, new Date());

    expect(await readTile(owner.id, version.id)).toBeNull();
  });
});

describe("emptyTrash", () => {
  it("removes a file's picture with it, unless a copy of the file uses the same one", async () => {
    const { user, team } = await seedUser();
    const alone = await upload(user.id);
    const copied = await upload(user.id);

    await db.transaction(async (tx) => {
      await insertUploadedFile(tx, {
        estateId: team.id,
        uploadedById: user.id,
        name: "Minutes (copy)",
        storageKey: copied.version.storageKey,
        previewKey: copied.version.previewKey,
        sampleKey: null,
      });
    });

    for (const { id, version } of [alone, copied]) {
      stored.set(getTilePictureKey(version.previewKey ?? ""), REDRAWN);
      await putInTrash(id, user.id, new Date("2026-01-01T00:00:00Z"));
    }

    expect(await emptyTrash(new Date("2026-02-01T00:00:00Z"), 50)).toBe(2);

    for (const [{ version }, isKept] of [
      [alone, false],
      [copied, true],
    ] as const) {
      expect(stored.has(version.previewKey ?? "")).toBe(isKept);
      expect(stored.has(getTilePictureKey(version.previewKey ?? ""))).toBe(isKept);
    }
  });
});
