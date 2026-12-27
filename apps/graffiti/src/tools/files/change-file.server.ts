import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FiledValueSetBy } from "@graffiti/shared/records/enums.ts";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { files } from "../../../db/schema/index";
import { findOrCreateVendor } from "../vendors/find-or-create-vendor.server";
import { requireFilesTeam } from "./require-files-team.server";
import type { UpdateFileInput } from "./schema";

/** Changes what a person gave a value for. */
export const updateFile = async (
  userId: number,
  { id, name, description, vendor, broker }: UpdateFileInput,
) => {
  const estateId = await requireFilesTeam(userId, "files.tag");

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(files)
      .set({
        // Drizzle refuses an update that sets nothing.
        updatedAt: new Date(),
        name,
        ...(description !== undefined && {
          description,
          descriptionSetBy: FiledValueSetBy.PERSON,
        }),
        ...(broker !== undefined && {
          brokerId: broker === null ? null : await findOrCreateVendor(tx, estateId, broker),
          brokerSetBy: FiledValueSetBy.PERSON,
        }),
        ...(vendor !== undefined && {
          vendorId: vendor === null ? null : await findOrCreateVendor(tx, estateId, vendor),
          vendorSetBy: FiledValueSetBy.PERSON,
        }),
      })
      .where(
        and(
          isTeamDocument(estateId, id),
          vendor !== undefined || broker !== undefined ? isNull(files.bidId) : undefined,
        ),
      )
      .returning({
        id: files.id,
      });

    if (!updated) {
      throw notFound();
    }
  });
};

const isTeamDocument = (estateId: number, id: string) =>
  and(eq(files.id, id), eq(files.estateId, estateId), isNull(files.deletedAt));

const notFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "File not found",
  });
