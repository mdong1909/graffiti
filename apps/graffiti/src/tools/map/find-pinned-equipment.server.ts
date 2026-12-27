import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { Marker } from "@graffiti/shared/estate-map/map-file.ts";
import { and, eq, inArray } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { equipment, equipmentItems } from "../../../db/schema/index";
import { lockEquipment, refuse } from "../equipment/lock-equipment.server";

type PinColumns = {
  equipmentId: string | null;
  equipmentItemId: string | null;
};

/** Which columns of a pin hold each piece of equipment, by the id a marker knows it by. */
export type PinnedEquipment = ReadonlyMap<string, PinColumns>;

/** What equipment markers mark. One that isn't the team's own is refused, so its id can't reach another estate's. */
export const findPinnedEquipment = async (
  tx: Tx,
  estateId: number,
  markers: ReadonlyArray<Marker>,
): Promise<PinnedEquipment> => {
  const ids = markers.flatMap(({ kind, equipmentId }) =>
    kind === "equipment" && equipmentId ? [equipmentId] : [],
  );

  if (ids.length === 0) {
    return new Map();
  }

  const tiles = await tx
    .select({ id: equipment.id })
    .from(equipment)
    .where(and(eq(equipment.estateId, estateId), inArray(equipment.id, ids)));

  const items = await tx
    .select({ id: equipmentItems.id })
    .from(equipmentItems)
    .innerJoin(equipment, eq(equipment.id, equipmentItems.equipmentId))
    .where(and(eq(equipment.estateId, estateId), inArray(equipmentItems.id, ids)));

  const found = new Map<string, PinColumns>([
    ...tiles.map(({ id }) => [id, { equipmentId: id, equipmentItemId: null }] as const),
    ...items.map(({ id }) => [id, { equipmentId: null, equipmentItemId: id }] as const),
  ]);

  if (ids.some((id) => !found.has(id))) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Equipment on the map isn't the team's",
      userMessage: "It has equipment on it that isn’t in the Equipment tool.",
    });
  }

  return found;
};

/**
 * Refuses one of the team's that can't be put on the map any more: someone may have retired it, or told a tile's things apart, while
 * the form was open. Locks its tile, so neither can happen before the pin is saved.
 */
export const checkCanPlace = async (tx: Tx, estateId: number, id: string | undefined) => {
  if (id === undefined) {
    return;
  }

  const [item] = await tx
    .select({
      tileId: equipmentItems.equipmentId,
    })
    .from(equipmentItems)
    .where(eq(equipmentItems.id, id));

  const { tile, items } = await lockEquipment(tx, estateId, item?.tileId ?? id);

  const canPlace = item
    ? items.some((each) => each.id === id && each.retiredAt === null)
    : items.length === 0;

  if (tile.retiredAt !== null || !canPlace) {
    throw refuse("It can’t be put on the map any more. Reload the page to see what can.");
  }
};
