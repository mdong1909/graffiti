import { writeMapFile } from "@graffiti/shared/estate-map/map-file.ts";
import type { Marker } from "@graffiti/shared/estate-map/map-file.ts";
import { and, asc, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { estateMaps, mapPins } from "../../../db/schema/index";
import type { Thing } from "../define-thing";
import { MAP_PATH } from "./paths";

/** The estate's map with what's on it, or null before one is imported. */
export const findMap = async (estateId: number) =>
  await db.transaction(
    async (tx) => {
      const [map] = await tx.select().from(estateMaps).where(eq(estateMaps.estateId, estateId));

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

export const findMapId = async (estateId: number) => {
  const [map] = await db
    .select({ id: estateMaps.id })
    .from(estateMaps)
    .where(eq(estateMaps.estateId, estateId));

  return map?.id ?? null;
};

/** Every marker on a map, in the order they were added. */
export const findMarkers = async (tx: Tx, mapId: string): Promise<Array<Marker>> => {
  const pins = await tx
    .select()
    .from(mapPins)
    .where(eq(mapPins.mapId, mapId))
    .orderBy(asc(mapPins.createdAt), asc(mapPins.id));

  return pins.map((pin) => ({
    id: pin.id,
    kind: pin.kind,
    floorId: pin.floorId,
    at: [pin.x, pin.y],
    name: pin.name ?? undefined,
    note: pin.note ?? undefined,
    equipmentId: pin.equipmentItemId ?? pin.equipmentId ?? undefined,
    placeId: pin.placeId ?? undefined,
    level: pin.level ?? undefined,
    facing: pin.facing ?? undefined,
  }));
};

/** The ids of the items and tiles that are on a team's map. */
export const findMappedEquipment = async (estateId: number) => {
  const pins = await db
    .select({
      equipmentId: mapPins.equipmentId,
      itemId: mapPins.equipmentItemId,
    })
    .from(mapPins)
    .innerJoin(estateMaps, eq(estateMaps.id, mapPins.mapId))
    .where(and(eq(estateMaps.estateId, estateId), eq(mapPins.kind, "equipment")));

  return pins.flatMap(({ equipmentId, itemId }) => itemId ?? equipmentId ?? []);
};

/** Every event about the map opens it. */
export const findMapThings = async (estateId: number, ids: ReadonlyArray<string>) => {
  if (ids.length === 0) {
    return new Map<string, Thing>();
  }

  const mapId = await findMapId(estateId);

  return new Map<string, Thing>(mapId === null ? [] : [[mapId, { href: MAP_PATH, state: null }]]);
};
