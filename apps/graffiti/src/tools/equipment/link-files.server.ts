import type { LinkFileInput, UnlinkFileInput } from "@graffiti/shared/equipment/inputs.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { equipmentFiles, equipmentUnits } from "../../../db/schema/index";
import { lockFiles } from "../files/add-file.server";
import { getItem, lockEquipment } from "./lock-equipment.server";
import { requireEquipmentTeam } from "./require-equipment-team.server";

/** Says that a file is about a tile, one of its items, or only what's there now. Linking it twice adds one link. */
export const linkFile = async (
  userId: number,
  { id, itemId, isOnlyThisUnit, fileId }: LinkFileInput,
) => {
  const estateId = await requireEquipmentTeam(userId);

  await db.transaction(async (tx) => {
    const locked = await lockEquipment(tx, estateId, id);
    const item = itemId === null ? null : getItem(locked, itemId);
    const [file] = await lockFiles(tx, estateId, [fileId]);

    if (!file) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "File not found",
        userMessage: "That file isn’t there any more. Pick another.",
      });
    }

    const [unit] =
      item && isOnlyThisUnit
        ? await tx
            .select({
              id: equipmentUnits.id,
            })
            .from(equipmentUnits)
            .where(and(eq(equipmentUnits.itemId, item.id), isNull(equipmentUnits.replacedOn)))
        : [];

    await tx
      .insert(equipmentFiles)
      .values({
        equipmentId: id,
        itemId: item?.id,
        unitId: unit?.id,
        fileId,
      })
      .onConflictDoNothing();
  });
};

/** Takes a file off the equipment. The file itself stays in Files. */
export const unlinkFile = async (userId: number, { id, linkId }: UnlinkFileInput) => {
  const estateId = await requireEquipmentTeam(userId);

  await db.transaction(async (tx) => {
    await lockEquipment(tx, estateId, id);
    await tx
      .delete(equipmentFiles)
      .where(and(eq(equipmentFiles.id, linkId), eq(equipmentFiles.equipmentId, id)));
  });
};
