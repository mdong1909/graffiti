import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { Marker } from "@graffiti/shared/estate-map/map-file.ts";

/** A marker as its row keeps it. Only a camera has a name and faces somewhere. */
export const toPinRow = ({ id, kind, name, note, floorId, at, placeId, level, facing }: Marker) => {
  if (kind === "equipment") {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Equipment can’t be put on the map yet",
    });
  }

  return {
    id,
    kind,
    name: kind === "camera" ? (name ?? null) : null,
    note: note || null,
    floorId,
    x: at[0],
    y: at[1],
    placeId: placeId ?? null,
    level: level ?? null,
    facing: kind === "camera" ? (facing ?? null) : null,
  };
};
