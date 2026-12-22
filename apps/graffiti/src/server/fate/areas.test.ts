import { describe, expect, it } from "vite-plus/test";

import { AREA_MUTATIONS, AREA_TYPES } from "./areas";

type AreaMutation = (typeof AREA_MUTATIONS)[keyof typeof AREA_MUTATIONS];

type AreaType = (typeof AREA_TYPES)[number];

const typeModules = import.meta.glob<{ default: ReadonlyArray<AreaType> }>(
  ["./*/types.ts", "../../tools/**/fate.server.ts", "../../tools/**/*.fate.server.ts"],
  {
    eager: true,
  },
);

// Typed as a map of mutation maps, but only exports named `<area>Mutations` are read as one.
const mutationModules = import.meta.glob<Record<string, Readonly<Record<string, AreaMutation>>>>(
  [
    "./*/mutations.ts",
    "../../tools/**/mutations.server.ts",
    "../../tools/**/*.mutations.server.ts",
  ],
  {
    eager: true,
  },
);

describe("areas", () => {
  it("registers every fate type an area exports", () => {
    for (const [path, module] of Object.entries(typeModules)) {
      for (const type of module.default) {
        expect(AREA_TYPES, path).toContain(type);
      }
    }
  });

  it("registers every mutation an area exports", () => {
    const registered = new Set(Object.values(AREA_MUTATIONS));

    for (const [path, module] of Object.entries(mutationModules)) {
      const mutationMaps = Object.entries(module).filter(([name]) => name.endsWith("Mutations"));

      expect(mutationMaps.length, path).toBeGreaterThan(0);

      for (const [, mutations] of mutationMaps) {
        for (const mutation of Object.values(mutations)) {
          expect(registered.has(mutation), path).toBe(true);
        }
      }
    }
  });
});
