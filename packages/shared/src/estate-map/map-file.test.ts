import { describe, expect, it } from "vite-plus/test";

import exampleEstate from "./example-estate.json";
import { checkMap, parseMapFile, writeMapFile } from "./map-file.ts";

const SQUARE = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
];

const createFile = (changes: object = {}) => ({
  version: 1,
  name: "Kestrel Gardens",
  homeTypes: [{ id: "small", name: "1-bedroom" }],
  floors: [
    { id: "ground", name: "Ground", outline: SQUARE, roads: [], paths: [], bays: [], trees: [] },
  ],
  towers: [
    {
      id: "tower-1",
      name: "Tower 1",
      levels: 5,
      stacks: [
        {
          id: "stack-01",
          number: "01",
          typeId: "small",
          firstLevel: 1,
          lastLevel: 5,
          outline: SQUARE,
        },
      ],
    },
  ],
  places: [],
  markers: [],
  ...changes,
});

const findProblems = (changes: object) =>
  parseMapFile(JSON.stringify(createFile(changes))).problems;

const CAMERA = { id: "gate", kind: "camera", name: "Gate", floorId: "ground", at: [1, 1] };

describe("parseMapFile", () => {
  it("reads the example estate", () => {
    expect(parseMapFile(JSON.stringify(exampleEstate)).estate?.name).toBe("Kestrel Gardens");
  });

  it("refuses a file that isn't JSON", () => {
    expect(parseMapFile("%PDF-1.7").problems).toEqual([
      "This isn’t a map file: it can’t be read as JSON",
    ]);
  });

  it("refuses a version it doesn't know", () => {
    expect(findProblems({ version: 2 })).toEqual(["It was made for another version of the map"]);
  });

  it("says where in the file something is missing", () => {
    expect(findProblems({ markers: [{ ...CAMERA, at: [1] }] })).toEqual([
      "“markers.0.at” is missing, or isn’t what it should be",
    ]);
  });

  it("names a marker on a floor or at a place the file doesn't have", () => {
    const markers = [{ ...CAMERA, floorId: "roof", placeId: "pool" }];

    expect(findProblems({ markers })).toEqual([
      "Gate is on a floor that isn’t in the file, “roof”",
      "Gate belongs to a place that isn’t in the file, “pool”",
    ]);
  });

  it("refuses a marker above the top of its tower", () => {
    expect(findProblems({ markers: [{ ...CAMERA, placeId: "stack-01", level: 6 }] })).toEqual([
      "Gate is on a level that Tower 1 doesn’t have",
    ]);
  });

  it("refuses a camera, equipment or note without what it's about", () => {
    const spot = { floorId: "ground", at: [1, 1] };

    expect(
      findProblems({
        markers: [
          { ...spot, id: "a", kind: "camera" },
          { ...spot, id: "b", kind: "equipment" },
          { ...spot, id: "c", kind: "note", note: "" },
        ],
      }),
    ).toEqual([
      "The camera “a” has no name",
      "The equipment “b” doesn’t say which item it is",
      "The note “c” is empty",
    ]);
  });

  it("refuses two things with one id, which issues couldn't tell apart", () => {
    expect(findProblems({ markers: [{ ...CAMERA, id: "stack-01" }] })).toEqual([
      "Two things have the id “stack-01”",
    ]);
  });

  it("refuses two floors or two home types with one id", () => {
    const { floors, homeTypes } = createFile();

    expect(
      findProblems({
        floors: [...floors, ...floors],
        homeTypes: [...homeTypes, ...homeTypes],
      }),
    ).toEqual(["Two floors have the id “ground”", "Two home types have the id “small”"]);
  });

  it("refuses a stack that is taller than its tower", () => {
    const [tower] = createFile().towers;

    expect(findProblems({ towers: [{ ...tower, levels: 3 }] })).toEqual([
      "Stack 01 has levels that Tower 1 doesn’t",
    ]);
  });
});

describe("checkMap", () => {
  const { estate } = parseMapFile(JSON.stringify(createFile()));

  const checkWithNotes = (count: number, note: string) => {
    if (!estate) {
      throw new Error("The test's own map can't be read");
    }

    const markers = Array.from({ length: count }, (_, index) => ({
      id: `note-${index}`,
      kind: "note" as const,
      floorId: "ground",
      at: [1, 1] as [number, number],
      note,
    }));

    return checkMap({ ...estate, markers });
  };

  it("refuses a map that would be too large to import again", () => {
    expect(checkWithNotes(1000, "a".repeat(500)).problems).toEqual([
      "It’s over 500 KB, which is more than a map can hold",
    ]);
  });

  it("counts bytes, as a file's size does", () => {
    expect(checkWithNotes(500, "a".repeat(500)).problems).toBeNull();
    expect(checkWithNotes(500, "水".repeat(500)).problems).toEqual([
      "It’s over 500 KB, which is more than a map can hold",
    ]);
  });

  it("lets a nearly full map be written and read again", () => {
    const full = checkWithNotes(850, "a".repeat(500)).estate;

    expect(full && parseMapFile(writeMapFile(full)).estate).toEqual(full);
    expect(full?.markers).toHaveLength(850);
  });
});
