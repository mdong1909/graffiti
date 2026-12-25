import { getStatusWords } from "./file-status";
import { formatDay } from "./format-day";
import type { FileRow } from "./views";

/** Every word typed is somewhere in what the app shows about the file, its signers included. */
export const matchesWords = (file: FileRow, words: string) => {
  const days = [file.addedOn, file.signedOn, file.startsOn, file.endsOn].filter(
    (day) => day !== null,
  );

  const text = [
    file.name,
    file.description,
    file.vendor,
    ...file.categories,
    ...getStatusWords(file),
    file.addedBy,
    file.datesConfirmedBy,
    file.endedBy,
    ...days,
    ...days.map(formatDay),
    ...file.signers,
  ]
    .join(" ")
    .toLowerCase();

  return words
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
};
