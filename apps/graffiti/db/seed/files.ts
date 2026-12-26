import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { insertUploadedFile } from "../../src/tools/files/add-file.server";
import { findOrCreateVendor } from "../../src/tools/vendors/find-or-create-vendor.server";
import { db } from "../client";
import { files, fileVersions, teams } from "../schema/index";
import { assertFound } from "./utils";

/** The file an envelope item is about, for one whose signing copy was seeded with `storageKey`. */
export const seedItemFile = async (upload: {
  teamId: number;
  uploadedById: number;
  name: string;
  storageKey: string;
}) =>
  await db.transaction(
    async (tx) => await insertUploadedFile(tx, { ...upload, previewKey: null, sampleKey: null }),
  );

type SeedFileOptions = {
  teamId: number;
  name?: string;
  vendor?: string;
  /** Null for a plain upload. */
  signedAt?: Date | null;
  createdAt?: Date;
};

/** A signed contract. Its PDF has a key, but nothing is stored there. */
export const seedFile = async ({
  teamId,
  name = "Lift contract",
  vendor,
  signedAt = new Date("2026-12-10T04:00:00Z"),
  createdAt,
}: SeedFileOptions) => {
  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
    }),
    "team",
  );

  const vendorId = vendor
    ? await db.transaction(async (tx) => await findOrCreateVendor(tx, teamId, vendor))
    : null;

  const [file] = await db
    .insert(files)
    .values({
      teamId,
      uploadedById: team.ownerUserId,
      contentType: "application/pdf",
      name,
      signedAt,
      createdAt,
      vendorId,
    })
    .returning();

  const [version] = await db
    .insert(fileVersions)
    .values({
      fileId: file.id,
      kind: signedAt ? FileVersionKind.SIGNED : FileVersionKind.UPLOADED,
      storageKey: `seed/${nanoid()}.pdf`,
      contentPageCount: signedAt ? 1 : null,
    })
    .returning();

  return { ...file, pdfId: version.id };
};
