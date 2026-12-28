export type FileOrder = "newest" | "oldest" | "name";

export const FILE_ORDERS: ReadonlyArray<{ value: FileOrder; label: string }> = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Name" },
];

/** `files` come the newest first. The day one was added can't sort them, because many share it. */
export const sortFiles = <File extends { name: string }>(
  files: ReadonlyArray<File>,
  order: FileOrder,
): ReadonlyArray<File> => {
  switch (order) {
    case "newest":
      return files;
    case "oldest":
      return files.toReversed();
    case "name":
      return files.toSorted((one, other) => names.compare(one.name, other.name));
  }
};

const names = new Intl.Collator("en", { numeric: true });
