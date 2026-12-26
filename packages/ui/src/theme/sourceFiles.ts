import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

export const REPO = path.resolve(import.meta.dirname, "../../../..");

/** Every TypeScript file of the apps and packages, for tests that check which stylesheets they import. */
export const sourceFiles = () =>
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
