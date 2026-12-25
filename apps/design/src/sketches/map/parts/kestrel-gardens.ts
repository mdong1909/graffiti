import exampleEstate from "@graffiti/shared/estate-map/example-estate.json";
import { parseMapFile } from "@graffiti/shared/estate-map/map-file.ts";

import equipmentPins from "./equipment-pins.json";

/** The made-up estate that the app's seed imports too. */
export const KESTREL_GARDENS = parseMapFile(JSON.stringify(exampleEstate)).estate;

/** With equipment on it, which the app can't have yet. */
export const KESTREL_WITH_EQUIPMENT = parseMapFile(
  JSON.stringify({
    ...exampleEstate,
    markers: [...exampleEstate.markers, ...equipmentPins],
  }),
).estate;

type EstateRecord = {
  /** An issue's title, and where in the place it is or how it stands. */
  issues?: ReadonlyArray<{ id: number; title: string; note: string }>;
  files?: ReadonlyArray<string>;
};

/** What the other tools know about a tower, stack or place, by its id. */
export type EstateRecords = Readonly<Record<string, EstateRecord>>;

/** Issues aren't built yet: these follow plan 0024. */
export const KESTREL_RECORDS: EstateRecords = {
  "stack-08": {
    issues: [
      { id: 42, title: "Water seeping through the ceiling", note: "#07-08, in progress" },
      { id: 57, title: "Riser door doesn’t close", note: "Level 11, to do" },
    ],
  },
  "stack-26": {
    issues: [{ id: 61, title: "Cracked window ledge", note: "#14-26, to do" }],
  },
  "tower-1": {
    files: ["Lift maintenance contract 2026"],
  },
  "main-pool": {
    issues: [{ id: 55, title: "Loose tiles by the steps", note: "in progress" }],
    files: ["Pool maintenance contract 2026", "Water test, December"],
  },
};
