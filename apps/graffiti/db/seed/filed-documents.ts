import { SuggestionStatus } from "@graffiti/shared/records/enums.ts";
import { nanoid } from "nanoid";

import { db } from "../client";
import { filedDocumentFiles, filedDocuments, vendors } from "../schema/index";

type SeedFiledDocumentOptions = {
  teamId: number;
  name?: string;
  vendor?: string;
  signedAt?: Date;
  startsOn?: string;
  endsOn?: string;
  /** What each PDF is called. Nothing is stored for them. */
  fileTitles?: ReadonlyArray<string>;
};

/** A filed contract whose dates nobody has confirmed. */
export const seedFiledDocument = async ({
  teamId,
  name = "Lift contract",
  vendor,
  signedAt = new Date("2026-12-10T04:00:00Z"),
  startsOn,
  endsOn,
  fileTitles = ["Contract.pdf"],
}: SeedFiledDocumentOptions) => {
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

  const [document] = await db
    .insert(filedDocuments)
    .values({
      teamId,
      name,
      signedAt,
      startsOn,
      endsOn,
      sourceTool: "esignature",
      sourceId: `envelope_${nanoid()}`,
      vendorId: vendorRow?.id,
    })
    .returning();

  const files = await db
    .insert(filedDocumentFiles)
    .values(
      fileTitles.map((title, index) => ({
        filedDocumentId: document.id,
        title,
        storageKey: `seed/${nanoid()}.pdf`,
        order: index + 1,
        contentPageCount: 1,
      })),
    )
    .returning();

  return { ...document, files };
};
