import type { CategoryRow, FileRow } from "./views";

/** The categories a file is in, then the ones the AI isn't sure of with a question mark. */
export const formatCategories = ({
  categories,
  unsureCategories,
}: Pick<FileRow, "categories" | "unsureCategories">) => {
  const names = [...categories, ...unsureCategories.map((name) => `${name}?`)];

  return names.length > 0 ? names.join(", ") : "No category";
};

/** What a category filter offers: each one with how many of these files are in it. */
export const getCategoryOptions = (
  categories: ReadonlyArray<Pick<CategoryRow, "id" | "name">>,
  files: ReadonlyArray<Pick<FileRow, "categories">>,
) =>
  categories.map(({ id, name }) => ({
    value: id,
    label: name,
    count: files.filter((file) => file.categories.includes(name)).length,
  }));

/** The files in any of the picked categories, or every one when none is picked. */
export const filterByCategories = <File extends Pick<FileRow, "categories">>(
  files: ReadonlyArray<File>,
  picked: ReadonlyArray<Pick<CategoryRow, "id" | "name">>,
) =>
  picked.length > 0
    ? files.filter((file) => picked.some(({ name }) => file.categories.includes(name)))
    : files;
