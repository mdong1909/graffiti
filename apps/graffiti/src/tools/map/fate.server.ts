import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { fateType } from "../../server/fate/define";
import { findMap, findMapId } from "./find-map.server";

type EstateMapRecord = {
  id: string;
  file: string;
};

/** `file` is the map as a map file's text, with what people have put on it. */
export const estateMapDataView = dataView<EstateMapRecord>("EstateMap")({
  id: true,
  file: true,
});

export type EstateMap = Entity<typeof estateMapDataView, "EstateMap">;

export const estateMapType = fateType<EstateMapRecord>({
  view: estateMapDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();
    const map = membership && (await findMap(membership.teamId));

    return map && ids.includes(map.id) ? [map] : [];
  },
  root: {
    name: "estateMap",
    id: async (ctx) => {
      const membership = await ctx.getMembership();
      const map = membership && (await findMapId(membership.teamId));

      return map ?? null;
    },
  },
});

export default [estateMapType];
