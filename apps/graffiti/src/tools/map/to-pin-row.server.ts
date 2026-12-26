import type { Marker } from "@graffiti/shared/estate-map/map-file.ts";

import type { PinnedEquipment } from "./find-pinned-equipment.server";

/** A marker as its row keeps it. Only a camera has a name and faces somewhere. */
export const toPinRow = (
  { id, kind, name, note, equipmentId, floorId, at, placeId, level, facing }: Marker,
  pinned: PinnedEquipment,
) => ({
  id,
  kind,
  name: kind === "camera" ? (name ?? null) : null,
  note: kind === "equipment" ? null : note || null,
  ...((kind === "equipment" && equipmentId && pinned.get(equipmentId)) || NO_EQUIPMENT),
  floorId,
  x: at[0],
  y: at[1],
  placeId: placeId ?? null,
  level: level ?? null,
  facing: kind === "camera" ? (facing ?? null) : null,
});

const NO_EQUIPMENT = { equipmentId: null, equipmentItemId: null };
