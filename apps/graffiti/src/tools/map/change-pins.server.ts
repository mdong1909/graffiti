import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { checkMap } from "@graffiti/shared/estate-map/map-file.ts";
import type { Marker } from "@graffiti/shared/estate-map/map-file.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { estateMaps, mapPins } from "../../../db/schema/index";
import { findMarkers } from "./find-map.server";
import { checkCanPlace, findPinnedEquipment } from "./find-pinned-equipment.server";
import { readOrRefuse } from "./read-or-refuse.server";
import { requireMapTeam } from "./require-map-team.server";
import type { MapPinInput } from "./schema";
import { toPinRow } from "./to-pin-row.server";

/** Puts a note, camera or piece of equipment on the estate's map. Sent again, it changes nothing. */
export const addMapPin = async (userId: number, pin: MapPinInput) => {
  await changePins(userId, async (tx, map, markers) => {
    if (markers.some(({ id }) => id === pin.id)) {
      return;
    }

    checkMarkers(map, [...markers, pin]);

    const pinned = await findPinnedEquipment(tx, map.estateId, [pin]);

    await checkCanPlace(tx, map.estateId, pin.equipmentId);

    const added = await tx
      .insert(mapPins)
      .values({
        ...toPinRow(pin, pinned),
        mapId: map.id,
        createdById: userId,
        updatedById: userId,
      })
      .onConflictDoNothing()
      .returning({ id: mapPins.id });

    // The id is another estate's.
    if (added.length === 0) {
      throw notFound();
    }
  });
};

export const updateMapPin = async (userId: number, pin: MapPinInput) => {
  await changePins(userId, async (tx, map, markers) => {
    const current = markers.find(({ id }) => id === pin.id);

    if (!current) {
      throw notFound();
    }

    checkMarkers(
      map,
      markers.map((marker) => (marker.id === pin.id ? pin : marker)),
    );

    const pinned = await findPinnedEquipment(tx, map.estateId, [pin]);

    // What's there can be moved, even once it's retired.
    if (pin.equipmentId !== current.equipmentId) {
      await checkCanPlace(tx, map.estateId, pin.equipmentId);
    }

    await tx
      .update(mapPins)
      .set({
        ...toPinRow(pin, pinned),
        updatedById: userId,
      })
      .where(eq(mapPins.id, pin.id));
  });
};

/** Gone for good. One that's already gone is left at that. */
export const removeMapPin = async (userId: number, id: string) => {
  await changePins(userId, async (tx, map) => {
    await tx.delete(mapPins).where(and(eq(mapPins.id, id), eq(mapPins.mapId, map.id)));
  });
};

type SavedMap = typeof estateMaps.$inferSelect;

/** Runs a change to the pins of the person's own estate, on its own: an import has to wait for it, and it for one. */
const changePins = async (
  userId: number,
  change: (tx: Tx, map: SavedMap, markers: ReadonlyArray<Marker>) => Promise<void>,
) => {
  const estateId = await requireMapTeam(userId, "map.annotate");

  await db.transaction(async (tx) => {
    const [map] = await tx
      .select()
      .from(estateMaps)
      .where(eq(estateMaps.estateId, estateId))
      .for("update");

    if (!map) {
      throw notFound();
    }

    await change(tx, map, await findMarkers(tx, map.id));
  });
};

const checkMarkers = ({ drawing }: SavedMap, markers: ReadonlyArray<Marker>) =>
  readOrRefuse(checkMap({ ...drawing, markers: [...markers] }));

const notFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "Not on the map",
    userMessage: "It isn’t on the map any more. Someone may have removed it.",
  });
