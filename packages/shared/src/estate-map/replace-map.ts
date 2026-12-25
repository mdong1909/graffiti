import { checkMap } from "./map-file.ts";
import type { Estate, Marker } from "./map-file.ts";

type MapToSave =
  | { estate: Estate; problems: null }
  | { estate: null; problems: ReadonlyArray<string> };

/**
 * What a map becomes when `file` is imported over what's there: its drawing, with the markers people have put on the
 * map. The file's own are only taken when there are none, so importing a backup doesn't add everything twice.
 */
export const replaceMap = (file: Estate, markers: ReadonlyArray<Marker>): MapToSave => {
  if (markers.length === 0) {
    return file.markers.some(({ kind }) => kind === "equipment")
      ? {
          estate: null,
          problems: ["It has equipment on it, which can’t be put on the map yet"],
        }
      : { estate: file, problems: null };
  }

  const floorIds = new Set(file.floors.map(({ id }) => id));
  const stranded = markers.filter(({ floorId }) => !floorIds.has(floorId));

  if (stranded.length > 0) {
    return {
      estate: null,
      problems: [
        `It leaves out a floor that has ${stranded.length === 1 ? "a note or camera" : `${stranded.length} notes or cameras`} on it`,
      ],
    };
  }

  return checkMap({ ...file, markers: markers.map((marker) => settleMarker(file, marker)) });
};

/** Leaves a marker at its spot, without a place or level that the new drawing doesn't have. */
const settleMarker = ({ towers, places }: Estate, marker: Marker): Marker => {
  const { placeId, level = 0 } = marker;
  const tower = towers.find(
    ({ id, stacks }) => id === placeId || stacks.some((stack) => stack.id === placeId),
  );

  if (!tower && !places.some(({ id }) => id === placeId)) {
    return { ...marker, placeId: undefined, level: undefined };
  }

  return tower && level > tower.levels ? { ...marker, level: undefined } : marker;
};
