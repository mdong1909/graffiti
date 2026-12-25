import { writeMapFile } from "@graffiti/shared/estate-map/map-file.ts";
import type { Marker } from "@graffiti/shared/estate-map/map-file.ts";
import { asc, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { estateMaps, mapPins } from "../../../db/schema/index";
import { MAP_PATH } from "./paths";

/** The estate's map with what's on it, or null before one is imported. */
export const findMap = async (teamId: number) =>
  await db.transaction(
    async (tx) => {
      const [map] = await tx.select().from(estateMaps).where(eq(estateMaps.teamId, teamId));

      if (!map) {
        return null;
      }

      return {
        id: map.id,
        file: writeMapFile({
          ...map.drawing,
          markers: await findMarkers(tx, map.id),
        }),
      };
    },
    // An import between the two reads would otherwise put its pins on the old drawing.
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );

export const findMapId = async (teamId: number) => {
  const [map] = await db
    .select({ id: estateMaps.id })
    .from(estateMaps)
    .where(eq(estateMaps.teamId, teamId));

  return map?.id ?? null;
};

/** Every marker on a map, in the order they were added. */
export const findMarkers = async (tx: Tx, mapId: string): Promise<Array<Marker>> => {
  const pins = await tx
    .select()
    .from(mapPins)
    .where(eq(mapPins.mapId, mapId))
    .orderBy(asc(mapPins.createdAt), asc(mapPins.id));

  return pins.map(({ id, kind, name, note, floorId, x, y, placeId, level, facing }) => ({
    id,
    kind,
    floorId,
    at: [x, y],
    name: name ?? undefined,
    note: note ?? undefined,
    placeId: placeId ?? undefined,
    level: level ?? undefined,
    facing: facing ?? undefined,
  }));
};

/** Every event about the map opens it. */
export const findMapLinks = async (teamId: number, ids: ReadonlyArray<string>) => {
  if (ids.length === 0) {
    return new Map<string, string>();
  }

  const mapId = await findMapId(teamId);

  return new Map(mapId === null ? [] : [[mapId, MAP_PATH]]);
};
