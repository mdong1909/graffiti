import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, it } from "vite-plus/test";

const MANTINE = path.dirname(fileURLToPath(import.meta.resolve("@mantine/core/styles.css")));
const REPO = path.resolve(import.meta.dirname, "../../../..");

const read = (file: string) => readFileSync(file, "utf8");
const classesIn = (code: string) => code.match(/\bm_[\da-f]+\b/g) ?? [];

/** Every source file of the apps and packages. */
const sourceFiles = () =>
  ["apps", "packages"]
    .flatMap((group) =>
      readdirSync(path.join(REPO, group)).map((name) => path.join(REPO, group, name)),
    )
    .flatMap((project) => [path.join(project, "src"), path.join(project, "pages")])
    .filter((folder) => existsSync(folder))
    .flatMap((folder) =>
      readdirSync(folder, { recursive: true, encoding: "utf8" })
        .filter((file) => /\.tsx?$/.test(file))
        .map((file) => path.join(folder, file)),
    );

/** The names both apps and the packages import from Mantine, without types. */
const importedNames = () => {
  const names = new Set<string>();

  for (const file of sourceFiles()) {
    const imports = read(file).matchAll(/import \{([^}]*)\} from "@mantine\/core"/g);

    for (const [, list] of imports) {
      for (const item of list.split(",").map((part) => part.trim())) {
        if (item && !item.startsWith("type ")) {
          names.add(item.split(" as ")[0]);
        }
      }
    }
  }

  return names;
};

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

it("imports the styles of every Mantine component the apps use", () => {
  const modules = new Map<string, string>();

  for (const [, list, target] of read(path.join(MANTINE, "esm/index.mjs")).matchAll(
    /import \{([^}]*)\} from "([^"]+)"/g,
  )) {
    list.split(",").forEach((item) => modules.set(item.trim(), target));
  }

  const used = new Set<string>();
  const seen = new Set<string>();

  for (const name of importedNames()) {
    const target = modules.get(name);

    if (!target) {
      throw new Error(`Mantine's index no longer imports ${name} the way this test reads it`);
    }

    collectClasses(path.join(MANTINE, "esm", target), used, seen);
  }

  const imported = read(path.join(import.meta.dirname, "mantine.css"));
  const missing = readdirSync(path.join(MANTINE, "styles")).filter(
    (file) =>
      file.endsWith(".layer.css") &&
      !imported.includes(`"@mantine/core/styles/${file}"`) &&
      classesIn(read(path.join(MANTINE, "styles", file))).some((name) => used.has(name)),
  );

  expect(used.size).toBeGreaterThan(100);
  expect(missing).toEqual([]);
});
