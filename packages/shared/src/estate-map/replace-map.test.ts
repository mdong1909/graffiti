import { describe, expect, it } from "vite-plus/test";

import exampleEstate from "./example-estate.json";
import { parseMapFile } from "./map-file.ts";
import type { Estate, Marker } from "./map-file.ts";
import { replaceMap } from "./replace-map.ts";

const readExample = (): Estate => {
  const { estate } = parseMapFile(JSON.stringify(exampleEstate));

  if (!estate) {
    throw new Error("The example can't be read");
  }

  return estate;
};

const EXAMPLE = readExample();

const NOTE: Marker = {
  id: "mine",
  kind: "note",
  note: "Slippery",
  floorId: "ground",
  at: [430, 276],
  placeId: "main-pool",
};

describe("replaceMap", () => {
  it("takes the file's own markers when the map has none", () => {
    expect(replaceMap(EXAMPLE, []).estate?.markers).toEqual(EXAMPLE.markers);
  });

  it("keeps what's on the map and leaves out the file's", () => {
    expect(replaceMap(EXAMPLE, [NOTE]).estate?.markers).toEqual([NOTE]);
  });

  it("lets go of a place or level that the new drawing doesn't have, and keeps the spot", () => {
    const [, , ...towers] = EXAMPLE.towers;
    const file = { ...EXAMPLE, towers, places: [] };
    const settled = replaceMap(file, [
      NOTE,
      { ...NOTE, id: "high", placeId: towers[0]?.id, level: 99 },
    ]).estate?.markers;

    expect(settled).toEqual([
      { ...NOTE, placeId: undefined, level: undefined },
      { ...NOTE, id: "high", placeId: towers[0]?.id, level: undefined },
    ]);
  });

  it("refuses a file without a floor that has something on it", () => {
    const basement: Marker = { ...NOTE, floorId: "basement", placeId: undefined };
    const file = { ...EXAMPLE, floors: EXAMPLE.floors.slice(0, 1) };

    expect(replaceMap(file, [basement]).problems).toEqual([
      "It leaves out a floor that has a note or camera on it",
    ]);
  });

  it("refuses a marker with the id of something in the file", () => {
    expect(replaceMap(EXAMPLE, [{ ...NOTE, id: "main-pool" }]).problems).toEqual([
      "Two things have the id “main-pool”",
    ]);
  });

  it("refuses equipment, which has nowhere to be kept yet", () => {
    const pump: Marker = { ...NOTE, kind: "equipment", equipmentId: "pump", note: undefined };

    expect(replaceMap({ ...EXAMPLE, markers: [pump] }, []).problems).toEqual([
      "It has equipment on it, which can’t be put on the map yet",
    ]);
  });
});
