import { selectedEntry } from "@graffiti/shared/markdown/treeSelection.ts";
import { FileTree as PierreFileTree, useFileTree } from "@pierre/trees/react";

import classes from "./pierre.module.css";

/**
 * A tree of file paths, rendered by @pierre/trees in the app's theme: a repository's files, a
 * change's touched paths, a docs site's pages.
 */
export function FileTree({
  paths,
  height = 320,
  search = false,
  onSelect,
}: {
  paths: ReadonlyArray<string>;
  height?: number | undefined;
  /** A filter box above the tree. */
  search?: boolean | undefined;
  /**
   * Called when a row is selected, with its path and whether it's a directory: Pierre selects a
   * directory's row as it expands it, so a caller opening files skips those.
   */
  onSelect?: ((path: string, entry: { directory: boolean }) => void) | undefined;
}) {
  const { model } = useFileTree({
    paths,
    initialExpansion: "open",
    search,
    ...(onSelect && {
      onSelectionChange: (selected: ReadonlyArray<string>) => {
        const entry = selectedEntry(selected);
        if (entry) {
          onSelect(entry.path, { directory: entry.directory });
        }
      },
    }),
  });
  return <PierreFileTree model={model} className={classes.pierre} style={{ height }} />;
}
