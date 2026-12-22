import path from "node:path";

const REPO_ROOT = path.join(import.meta.dirname, "../../../..");

export const repoPath = (...segments: Array<string>) => path.join(REPO_ROOT, ...segments);
