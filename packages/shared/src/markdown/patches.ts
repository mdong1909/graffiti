import { parseDiffFromFile, parsePatchFiles } from "@pierre/diffs";

/**
 * One file's change, as a patch (`--- a/x`, `+++ b/x`, then its hunks) or as the whole file before
 * and after.
 */
export type FileEdit = { patch: string } | { path: string; before: string; after: string };

/** The lines an edit added and removed. */
export interface EditSize {
  added: number;
  removed: number;
}

const FILE_HEADER = "diff --git ";

/**
 * A unified diff of several files, as git writes one, split into each file's patch, which is what
 * `<DiffBlock>` shows. Each file's part starts at its `diff --git` line; one only counts at a
 * line's start, so a changed line that reads like one stays in its file.
 */
export function filePatches(patch: string): Array<string> {
  const files: Array<string> = [];
  let start = -1;
  let at = 0;
  while (at < patch.length) {
    const end = patch.indexOf("\n", at);
    if (patch.startsWith(FILE_HEADER, at)) {
      if (start !== -1) {
        files.push(patch.slice(start, at));
      }
      start = at;
    }
    at = end === -1 ? patch.length : end + 1;
  }
  if (start !== -1) {
    files.push(patch.slice(start));
  }
  return files;
}

/**
 * The lines an edit added and removed across its files, counted from each file's hunks, or from the
 * lines that differ between its before and after. A binary file's patch has no hunks, so it counts
 * nothing.
 */
export function editSize(edits: ReadonlyArray<FileEdit>): EditSize {
  let added = 0;
  let removed = 0;
  for (const edit of edits) {
    const files =
      "patch" in edit
        ? parsePatchFiles(edit.patch).flatMap((parsed) => parsed.files)
        : [
            parseDiffFromFile(
              { name: edit.path, contents: edit.before },
              { name: edit.path, contents: edit.after },
            ),
          ];
    for (const hunk of files.flatMap((file) => file.hunks)) {
      added += hunk.additionLines;
      removed += hunk.deletionLines;
    }
  }
  return { added, removed };
}
