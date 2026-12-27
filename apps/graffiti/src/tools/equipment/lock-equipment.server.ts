import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { equipment, equipmentItems } from "../../../db/schema/index";

/** One of the team's tiles with its items, which nobody else can change until the transaction ends. */
export const lockEquipment = async (tx: Tx, estateId: number, id: string) => {
  const [tile] = await tx
    .select()
    .from(equipment)
    .where(and(eq(equipment.id, id), eq(equipment.estateId, estateId)))
    .for("update");

  if (!tile) {
    throw notFound();
  }

  const items = await tx.select().from(equipmentItems).where(eq(equipmentItems.equipmentId, id));

  return { tile, items };
};

type LockedEquipment = Awaited<ReturnType<typeof lockEquipment>>;

/** Refuses an item of another tile, so its id can't reach another estate's. */
export const getItem = ({ items }: LockedEquipment, itemId: string) => {
  const item = items.find(({ id }) => id === itemId);

  if (!item) {
    throw notFound();
  }

  return item;
};

/** What can't be done, said to whoever tried. */
export const refuse = (userMessage: string) =>
  new AppError(AppErrorCode.INVALID_REQUEST, {
    message: userMessage,
    userMessage,
  });

const notFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "Equipment not found",
  });
