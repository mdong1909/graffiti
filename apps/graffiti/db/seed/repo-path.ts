import { existsSync } from "node:fs";
import path from "node:path";

const findRepoRoot = (directory: string): string => {
  if (existsSync(path.join(directory, "pnpm-workspace.yaml"))) {
    return directory;
  }

  const parent = path.dirname(directory);

  if (parent === directory) {
    throw new Error("Run the seeds from inside the repository.");
  }

  return findRepoRoot(parent);
};

/**
 * Playwright loads the seeds as CommonJS, Void and tsx as ES modules, so neither `__dirname` nor
 * `import.meta` works in all three.
 */
export const repoPath = (...segments: Array<string>) =>
  path.join(findRepoRoot(process.cwd()), ...segments);
