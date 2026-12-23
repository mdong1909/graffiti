/** What a click in a file tree picked: its path as Pierre writes it, and whether it's a directory. */
export type TreeEntry = { path: string; directory: boolean };

/**
 * The entry Pierre's selection names, or null when nothing is selected. Pierre writes a
 * directory's path with a trailing `/` and selects a directory's row before expanding it.
 */
export function selectedEntry(selected: ReadonlyArray<string>): TreeEntry | null {
  const [path] = selected;
  return path ? { path, directory: path.endsWith("/") } : null;
}
