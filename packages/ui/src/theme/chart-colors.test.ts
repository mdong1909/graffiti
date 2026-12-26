import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { expect, it } from "vite-plus/test";

import { REPO, sourceFiles } from "./sourceFiles.ts";

const SHEET = path.join(import.meta.dirname, "chart-colors.css");

// The last two are helpers in `@graffiti/shared` that write the variables' names. It can't import the
// sheet, so whoever calls them does.
const DRAWS_WITH_CHART_COLORS = /--graffiti-chart-|\bseriesSwatch\(|\bstripColorVars\(/;

const read = (file: string) => readFileSync(file, "utf8");

const uiExports: Record<string, string> = JSON.parse(
  read(path.join(REPO, "packages/ui/package.json")),
).exports;

const resolveImport = (from: string, target: string) => {
  if (target.startsWith(".")) {
    const file = path.resolve(path.dirname(from), target);

    return [file, `${file}.tsx`, `${file}.ts`].find(
      (candidate) => path.extname(candidate) && existsSync(candidate),
    );
  }

  if (target.startsWith("@graffiti/charts/")) {
    return path.join(REPO, "packages/charts/src", target.slice("@graffiti/charts/".length));
  }

  const uiFile = target.startsWith("@graffiti/ui/")
    ? uiExports[`.${target.slice("@graffiti/ui".length)}`]
    : undefined;

  return uiFile && path.join(REPO, "packages/ui", uiFile);
};

const importsOf = new Map<string, Array<string>>();

/** The files loaded with this one, leaving out imports of types, which a build drops. */
const importedFiles = (file: string) => {
  const known = importsOf.get(file);

  if (known) {
    return known;
  }

  const files = [
    ...read(file).matchAll(/^(?:import|export) (?!type )(?:[^;"]*? from )?"([^"]+)"/gm),
  ]
    .map(([, target]) => resolveImport(file, target))
    .filter((target) => target !== undefined);

  importsOf.set(file, files);

  return files;
};

const loadsSheet = (file: string) => {
  const seen = new Set([file]);

  for (const loaded of seen) {
    if (loaded === SHEET) {
      return true;
    }

    if (/\.tsx?$/.test(loaded)) {
      importedFiles(loaded).forEach((next) => seen.add(next));
    }
  }

  return false;
};

it("loads the chart colors with every file that draws with them", () => {
  const drawing = sourceFiles().filter(
    (file) =>
      !file.startsWith(path.join(REPO, "packages/shared")) &&
      !/\.test\.tsx?$/.test(file) &&
      [file, ...importedFiles(file).filter((loaded) => loaded.endsWith(".module.css"))].some(
        (source) => DRAWS_WITH_CHART_COLORS.test(read(source)),
      ),
  );

  expect(drawing.length).toBeGreaterThan(30);
  expect(drawing.filter((file) => !loadsSheet(file))).toEqual([]);
});
