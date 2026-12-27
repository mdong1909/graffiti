import { checkMap, parseMapFile } from "@graffiti/shared/estate-map/map-file.ts";
import type { Estate } from "@graffiti/shared/estate-map/map-file.ts";
import { replaceMap } from "@graffiti/shared/estate-map/replace-map.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { eq, and, notInArray } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { estateMaps, mapPins, estates, tagDecisions } from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { findMarkers } from "./find-map.server";
import { findPinnedEquipment } from "./find-pinned-equipment.server";
import { readOrRefuse } from "./read-or-refuse.server";
import { requireMapTeam } from "./require-map-team.server";
import { toPinRow } from "./to-pin-row.server";

/** Saves a map file as the estate's map. What people have put on the map before stays on it. */
export const importMap = async (userId: number, text: string) => {
  const estateId = await requireMapTeam(userId, "map.manage");
  const file = readOrRefuse(parseMapFile(text));

  await db.transaction(async (tx) => {
    // Two first imports at once would otherwise both find no map.
    await tx.select({ id: estates.id }).from(estates).where(eq(estates.id, estateId)).for("update");

    // Holds off anyone changing a pin until the new drawing is in.
    const [current] = await tx
      .select({ id: estateMaps.id })
      .from(estateMaps)
      .where(eq(estateMaps.estateId, estateId))
      .for("update");

    const before = current ? await findMarkers(tx, current.id) : [];
    const next = readOrRefuse(replaceMap(file, before));
    const { markers, ...drawing } =
      before.length === 0 ? readOrRefuse(checkMap(withOwnIds(next))) : next;
    const imported = {
      drawing,
      importedById: userId,
      importedAt: new Date(),
    };

    const mapId = current?.id ?? generateDatabaseId("estate_map");

    if (current) {
      const keptIds = [
        ...drawing.places.map((p) => p.id),
        ...drawing.towers.flatMap((t) => [t.id, ...t.stacks.map((s) => s.id)]),
      ];
      await tx
        .delete(tagDecisions)
        .where(and(eq(tagDecisions.mapId, mapId), notInArray(tagDecisions.recordId, keptIds)));
      await tx.update(estateMaps).set(imported).where(eq(estateMaps.id, current.id));
    } else {
      await tx.insert(estateMaps).values({
        ...imported,
        id: mapId,
        estateId,
      });
    }

    if (before.length === 0) {
      await addMarkers(tx, { userId, estateId, mapId, markers });
    } else {
      await letGoOfPlaces(tx, before, markers);
    }

    await recordEvent(tx, {
      kind: current ? "map.replaced" : "map.imported",
      estateId,
      actor: {
        userId,
      },
      thingId: mapId,
      data: {
        title: `${drawing.name} map`,
      },
    });
  });
};

type AddMarkersOptions = {
  userId: number;
  estateId: number;
  mapId: string;
  markers: Estate["markers"];
};

/** The file's ids could belong to another estate's pins. */
const withOwnIds = (estate: Estate): Estate => ({
  ...estate,
  markers: estate.markers.map((marker) => ({ ...marker, id: generateDatabaseId("map_pin") })),
});

const addMarkers = async (tx: Tx, { userId, estateId, mapId, markers }: AddMarkersOptions) => {
  const pinned = await findPinnedEquipment(tx, estateId, markers);
  const rows = markers.map((marker) => ({
    ...toPinRow(marker, pinned),
    mapId,
    createdById: userId,
    updatedById: userId,
  }));

  // Postgres takes 65,535 values in one statement.
  for (let start = 0; start < rows.length; start += ROWS_AT_ONCE) {
    await tx.insert(mapPins).values(rows.slice(start, start + ROWS_AT_ONCE));
  }
};

const ROWS_AT_ONCE = 1000;

/** Saves the pins whose place or level the new drawing doesn't have. */
const letGoOfPlaces = async (tx: Tx, before: Estate["markers"], after: Estate["markers"]) => {
  const changed = after.filter(({ placeId, level }, index) => {
    const old = before[index];

    return old?.placeId !== placeId || old?.level !== level;
  });

  for (const { id, placeId = null, level = null } of changed) {
    await tx
      .update(mapPins)
      .set({
        placeId,
        level,
      })
      .where(eq(mapPins.id, id));
  }
};
