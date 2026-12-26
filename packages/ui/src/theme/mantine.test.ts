import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, it } from "vite-plus/test";

import { REPO, sourceFiles } from "./sourceFiles.ts";

const MANTINE = path.dirname(fileURLToPath(import.meta.resolve("@mantine/core/styles.css")));

const read = (file: string) => readFileSync(file, "utf8");
const classesIn = (code: string) => code.match(/\bm_[\da-f]+\b/g) ?? [];

/** The names a file imports from Mantine, without types. */
const importedNames = (code: string) =>
  [...code.matchAll(/import \{([^}]*)\} from "@mantine\/core"/g)]
    .flatMap(([, list]) => list.split(",").map((part) => part.trim()))
    .filter((item) => item && !item.startsWith("type "))
    .map((item) => item.split(" as ")[0]);

/** The Mantine sheets a stylesheet or a source file imports. */
const importedSheets = (code: string) =>
  [...code.matchAll(/^(?:@import|import) "@mantine\/core\/styles\/([^"]+)"/gm)].map(
    ([, sheet]) => sheet,
  );

/** Every class a Mantine module can put on an element, its own and those of the components it is built from. */
const collectClasses = (file: string, classes: Set<string>, seen: Set<string>) => {
  if (seen.has(file)) {
    return;
  }

  seen.add(file);

  const code = read(file);

  if (file.endsWith(".module.css.mjs")) {
    classesIn(code).forEach((name) => classes.add(name));
  }

  for (const [, target] of code.matchAll(/from "(\.[^"]+)"/g)) {
    collectClasses(path.resolve(path.dirname(file), target), classes, seen);
  }
};

it("loads the styles of every Mantine component with the files that draw it", () => {
  const modules = new Map<string, string>();

  for (const [, list, target] of read(path.join(MANTINE, "esm/index.mjs")).matchAll(
    /import \{([^}]*)\} from "([^"]+)"/g,
  )) {
    list.split(",").forEach((item) => modules.set(item.trim(), target));
  }

  const shared = importedSheets(read(path.join(import.meta.dirname, "mantine.css")));
  const otherSheets = readdirSync(path.join(MANTINE, "styles"))
    .filter((sheet) => sheet.endsWith(".layer.css") && !shared.includes(sheet))
    .map((sheet) => ({ sheet, classes: classesIn(read(path.join(MANTINE, "styles", sheet))) }));

  const classesByName = new Map<string, Set<string>>();

  const classesOf = (name: string) => {
    const known = classesByName.get(name);

    if (known) {
      return known;
    }

    const target = modules.get(name);

    if (!target) {
      throw new Error(`Mantine's index no longer imports ${name} the way this test reads it`);
    }

    const classes = new Set<string>();

    collectClasses(path.join(MANTINE, "esm", target), classes, new Set());
    classesByName.set(name, classes);

    return classes;
  };

  const missing = sourceFiles().flatMap((file) => {
    const code = read(file);
    const drawn = importedNames(code).map(classesOf);
    const own = importedSheets(code);

    return otherSheets
      .filter(
        ({ sheet, classes }) =>
          !own.includes(sheet) && classes.some((name) => drawn.some((used) => used.has(name))),
      )
      .map(({ sheet }) => `${path.relative(REPO, file)} needs ${sheet}`);
  });

  expect(
    new Set([...classesByName.values()].flatMap((classes) => [...classes])).size,
  ).toBeGreaterThan(100);
  expect(missing).toEqual([]);
});
