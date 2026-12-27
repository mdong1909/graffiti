import type { CategoryRow, FileRow } from "./views";

/** The files in any of the picked categories, or every one when none is picked. */
export const filterByCategories = <File extends Pick<FileRow, "categories">>(
  files: ReadonlyArray<File>,
  picked: ReadonlyArray<Pick<CategoryRow, "id" | "name">>,
) =>
  picked.length > 0
    ? files.filter((file) => picked.some(({ name }) => file.categories.includes(name)))
    : files;
