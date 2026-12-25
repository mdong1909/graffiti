import type { EstateRecords } from "./estate";
import kestrelGardens from "./kestrel-gardens.json";
import { parseMapFile } from "./map-file";

/** A made-up estate, read from the same kind of file an estate would import. */
export const KESTREL_GARDENS = parseMapFile(JSON.stringify(kestrelGardens)).estate;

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
