import { getStatusWords } from "./file-status";
import { formatDay } from "./format-day";
import type { FileRow } from "./views";

/** Every word typed is somewhere in what the app shows about the file, or in `signers`, their names and emails. */
export const matchesWords = (file: FileRow, words: string, signers: ReadonlyArray<string> = []) => {
  const days = [file.addedOn, file.signedOn, file.startsOn, file.endsOn].filter(
    (day) => day !== null,
  );

  const text = [
    file.name,
    file.description,
    file.vendor,
    file.area,
    ...getStatusWords(file),
    file.addedBy,
    file.datesConfirmedBy,
    file.endedBy,
    ...days,
    ...days.map(formatDay),
    ...signers,
  ]
    .join(" ")
    .toLowerCase();

  return words
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
};
