import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { and, asc, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";
import { findUnfiledSourceIds } from "../../files/file-document.server";
import type { TFileCompletedEnvelopesSweepJobDefinition } from "./file-completed-envelopes-sweep.server";

// Each one copies whole PDFs, and a large batch at once holds up the jobs that send signing emails. A backlog clears
// over the next runs.
const MAX_PER_RUN = 10;

/**
 * Files completed contracts that have no filed copy: the ones whose filing job failed, and the ones completed before
 * there was anywhere to file them.
 */
export const run = async ({
  io,
}: {
  payload: TFileCompletedEnvelopesSweepJobDefinition;
  io: JobRunIO;
}) => {
  const unfiledIds = await io.runTask("find-unfiled-envelopes", async () => {
    // One estate's contracts are few enough to compare by id, which keeps this out of the filed documents' tables.
    // Hidden ones count too: `deletedAt` takes a completed contract off a list, not off the record.
    const completed = await db
      .select({
        id: envelopes.id,
      })
      .from(envelopes)
      .where(
        and(
          eq(envelopes.type, EnvelopeType.DOCUMENT),
          eq(envelopes.status, DocumentStatus.COMPLETED),
        ),
      )
      .orderBy(asc(envelopes.completedAt));

    const unfiled = await findUnfiledSourceIds(
      "esignature",
      completed.map(({ id }) => id),
    );

    return unfiled.slice(0, MAX_PER_RUN);
  });

  for (const envelopeId of unfiledIds) {
    await io.triggerJob(`file-${envelopeId}`, {
      name: "internal.file-completed-envelope",
      payload: {
        envelopeId,
      },
    });
  }
};
