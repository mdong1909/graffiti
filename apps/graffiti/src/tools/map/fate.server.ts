import type { EquipmentForMap } from "@graffiti/shared/equipment/equipment-for-map.ts";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { fateType } from "../../server/fate/define";
import { findEquipmentForMap } from "../equipment/find-equipment-for-map.server";
import { findMap, findMapId } from "./find-map.server";

type EstateMapRecord = {
  id: string;
  file: string;
  /** What there is to put on it, with what's already there. */
  equipment: Array<EquipmentForMap>;
};

/** `file` is the map as a map file's text, with what people have put on it. */
export const estateMapDataView = dataView<EstateMapRecord>("EstateMap")({
  id: true,
  file: true,
  equipment: true,
});

export type EstateMap = Entity<typeof estateMapDataView, "EstateMap">;

/** The map with the equipment its pins name. */
export const findMapRecord = async (estateId: number): Promise<EstateMapRecord | null> => {
  const [map, equipment] = await Promise.all([findMap(estateId), findEquipmentForMap(estateId)]);

  return map && { ...map, equipment };
};

export const estateMapType = fateType<EstateMapRecord>({
  view: estateMapDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();
    const map = membership && (await findMapRecord(membership.estateId));

    return map && ids.includes(map.id) ? [map] : [];
  },
  root: {
    name: "estateMap",
    id: async (ctx) => {
      const membership = await ctx.getMembership();
      const map = membership && (await findMapId(membership.estateId));

      return map ?? null;
    },
  },
});

export default [estateMapType];
