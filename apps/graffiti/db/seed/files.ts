import { FileVersionKind, SuggestionStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { insertUploadedFile } from "../../src/tools/files/add-file.server";
import { db } from "../client";
import { files, fileVersions, teams, vendors } from "../schema/index";
import { assertFound } from "./utils";

/** The file an envelope item is about, for one whose signing copy was seeded with `storageKey`. */
export const seedItemFile = async (upload: {
  teamId: number;
  uploadedById: number;
  name: string;
  storageKey: string;
}) => await db.transaction(async (tx) => await insertUploadedFile(tx, upload));

/** A file with the same upload as another, for a second item of an envelope. */
export const seedFileCopy = async (fileId: string) => {
  const [source] = await db
    .select({
      teamId: files.teamId,
      uploadedById: files.uploadedById,
      name: files.name,
      storageKey: fileVersions.storageKey,
    })
    .from(files)
    .innerJoin(fileVersions, eq(fileVersions.fileId, files.id))
    .where(and(eq(files.id, fileId), eq(fileVersions.kind, FileVersionKind.UPLOADED)));

  return await seedItemFile(assertFound(source, "upload"));
};

type SeedFileOptions = {
  teamId: number;
  name?: string;
  vendor?: string;
  /** Null for a plain upload. */
  signedAt?: Date | null;
  createdAt?: Date;
  startsOn?: string;
  endsOn?: string;
};

/** A signed contract whose dates nobody has confirmed. Its PDF has a key, but nothing is stored there. */
export const seedFile = async ({
  teamId,
  name = "Lift contract",
  vendor,
  signedAt = new Date("2026-12-10T04:00:00Z"),
  createdAt,
  startsOn,
  endsOn,
}: SeedFileOptions) => {
  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
    }),
    "team",
  );

  const [vendorRow] = vendor
    ? await db
        .insert(vendors)
        .values({
          teamId,
          name: vendor,
          status: SuggestionStatus.APPROVED,
        })
        .returning()
    : [];

  const [file] = await db
    .insert(files)
    .values({
      teamId,
      uploadedById: team.ownerUserId,
      contentType: "application/pdf",
      name,
      signedAt,
      createdAt,
      startsOn,
      endsOn,
      vendorId: vendorRow?.id,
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
