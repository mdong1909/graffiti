import { listEquipmentForMap } from "@graffiti/shared/equipment/equipment-for-map.ts";
import { eq } from "drizzle-orm";
import { groupBy } from "remeda";

import { db } from "../../../db/client";
import { equipment, equipmentItems } from "../../../db/schema/index";

/** What a team can put on its map, with what's retired. */
export const findEquipmentForMap = async (estateId: number) => {
  const [tiles, items] = await Promise.all([
    db.select().from(equipment).where(eq(equipment.estateId, estateId)),
    db
      .select({
        item: equipmentItems,
      })
      .from(equipmentItems)
      .innerJoin(equipment, eq(equipment.id, equipmentItems.equipmentId))
      .where(eq(equipment.estateId, estateId)),
  ]);

  const itemsOf = groupBy(items, ({ item }) => item.equipmentId);

  return listEquipmentForMap(
    tiles.map((tile) => ({
      ...tile,
      retiredOn: toDay(tile.retiredAt),
      items: (itemsOf[tile.id] ?? []).map(({ item }) => ({
        ...item,
        retiredOn: toDay(item.retiredAt),
      })),
    })),
  );
};

/** Only whether there is one shows, so the time zone doesn't matter. */
const toDay = (at: Date | null) => at && at.toISOString().slice(0, 10);
