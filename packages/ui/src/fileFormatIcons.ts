import type { BrandIconPath } from "./brandIcon.tsx";
import type { FileIconDrawing } from "./pierreFileIcons.ts";

/** A file format Pierre has no icon of its own for, drawn by Graffiti on Pierre's page. */
export type FileFormatToken =
  | "pdf"
  | "docx"
  | "xlsx"
  | "pptx"
  | "csv"
  | "png"
  | "jpg"
  | "gif"
  | "mp4"
  | "mov"
  | "video"
  | "mp3"
  | "wav"
  | "audio"
  | "email"
  | "calendar";

/** The folded corner of Pierre's page icons. */
const FOLD = "M9.5 1a.5.5 0 0 1 .354.146l4 4A.5.5 0 0 1 14 5.5V6h-3a2 2 0 0 1-2-2V1z";

const PAGE: BrandIconPath = {
  d: "M8 4a3 3 0 0 0 3 3h3v5.5a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 2 12.5v-9A2.5 2.5 0 0 1 4.5 1H8z",
  opacity: 0.4,
};

// Stops where the label starts: any page behind the label would show through its cut-out letters.
const PAGE_ABOVE_LABEL: BrandIconPath = {
  d: "M8 4a3 3 0 0 0 3 3H2V3.5A2.5 2.5 0 0 1 4.5 1H8z",
  opacity: 0.4,
};

const LABEL =
  "M2.5 7h11A1.5 1.5 0 0 1 15 8.5v5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 1 13.5v-5A1.5 1.5 0 0 1 2.5 7z";
const LETTER_TOP = 8.5;
const LETTER_GAP = 0.9;

/**
 * The label's letters, 5 units tall with strokes 1 unit wide, so they stay legible at 16px. Each is
 * drawn in relative commands from its top left corner.
 */
const LETTERS = {
  A: {
    width: 3.2,
    d: "m1.1 0h1l1.1 5h-1.05l-.18-1h-.74l-.18 1h-1.05zm.5 1.8l-.22 1.3h.44z",
  },
  C: {
    width: 3,
    d: "m1.2 0h.6a1.2 1.2 0 0 1 1.2 1.2v.4h-1v-.35a.3.3 0 0 0-.3-.3h-.4a.3.3 0 0 0-.3.3v2.5a.3.3 0 0 0 .3.3h.4a.3.3 0 0 0 .3-.3v-.35h1v.4a1.2 1.2 0 0 1-1.2 1.2h-.6a1.2 1.2 0 0 1-1.2-1.2v-2.6a1.2 1.2 0 0 1 1.2-1.2z",
  },
  D: {
    width: 3,
    d: "h1.7a1.3 1.3 0 0 1 1.3 1.3v2.4a1.3 1.3 0 0 1-1.3 1.3h-1.7zm1 .95v3.1h.6a.4.4 0 0 0 .4-.4v-2.3a.4.4 0 0 0-.4-.4z",
  },
  F: { width: 2.8, d: "h2.8v1h-1.8v1.1h1.5v1h-1.5v1.9h-1z" },
  G: {
    width: 3,
    d: "m1.2 0h.6a1.2 1.2 0 0 1 1.2 1.2v.4h-1v-.35a.3.3 0 0 0-.3-.3h-.4a.3.3 0 0 0-.3.3v2.5a.3.3 0 0 0 .3.3h.4a.3.3 0 0 0 .3-.3v-.65h-.5v-.9h1.5v1.6a1.2 1.2 0 0 1-1.2 1.2h-.6a1.2 1.2 0 0 1-1.2-1.2v-2.6a1.2 1.2 0 0 1 1.2-1.2z",
  },
  I: { width: 1, d: "h1v5h-1z" },
  J: {
    width: 2.8,
    d: "m1.8 0h1v3.8a1.2 1.2 0 0 1-1.2 1.2h-.5a1.1 1.1 0 0 1-1.1-1.1v-.4h.95v.25a.3.3 0 0 0 .3.3h.25a.3.3 0 0 0 .3-.3z",
  },
  L: { width: 2.7, d: "h1v4h1.7v1h-2.7z" },
  M: { width: 4, d: "h1.1l.9 2.3.9-2.3h1.1v5h-1v-2.7l-.65 1.7h-.7l-.65-1.7v2.7h-1z" },
  N: { width: 3.2, d: "h1l1.2 2.7v-2.7h1v5h-1l-1.2-2.7v2.7h-1z" },
  O: {
    width: 3,
    d: "m1.2 0h.6a1.2 1.2 0 0 1 1.2 1.2v2.6a1.2 1.2 0 0 1-1.2 1.2h-.6a1.2 1.2 0 0 1-1.2-1.2v-2.6a1.2 1.2 0 0 1 1.2-1.2zm.1.95a.3.3 0 0 0-.3.3v2.5a.3.3 0 0 0 .3.3h.4a.3.3 0 0 0 .3-.3v-2.5a.3.3 0 0 0-.3-.3z",
  },
  P: {
    width: 3,
    d: "h1.9a1.1 1.1 0 0 1 1.1 1.1v.95a1.1 1.1 0 0 1-1.1 1.1h-.9v1.85h-1zm1 .95v1.25h.7a.3.3 0 0 0 .3-.3v-.65a.3.3 0 0 0-.3-.3z",
  },
  S: {
    width: 3,
    d: "m1.1 0h1.7v.95h-1.5a.35.35 0 0 0-.35.35v.35a.35.35 0 0 0 .35.35h.6a1.1 1.1 0 0 1 1.1 1.1v.8a1.1 1.1 0 0 1-1.1 1.1h-1.7v-.95h1.5a.35.35 0 0 0 .35-.35v-.4a.35.35 0 0 0-.35-.35h-.6a1.1 1.1 0 0 1-1.1-1.1v-.75a1.1 1.1 0 0 1 1.1-1.1z",
  },
  T: { width: 3, d: "h3v1h-1v4h-1v-4h-1z" },
  V: { width: 3.2, d: "h1.05l.55 3.4.55-3.4h1.05l-1 5h-1.2z" },
  W: {
    width: 4.4,
    d: "h1l.4 3.1.45-2.3h.7l.45 2.3.4-3.1h1l-.8 5h-.95l-.45-2.1-.45 2.1h-.95z",
  },
  X: { width: 3.2, d: "h1.1l.5 1.55.5-1.55h1.1l-1 2.5 1 2.5h-1.1l-.5-1.55-.5 1.55h-1.1l1-2.5z" },
  3: {
    width: 2.9,
    d: "h1.8a1.1 1.1 0 0 1 1.1 1.1v.6q0 .6-.5.8.5.2.5.8v.6a1.1 1.1 0 0 1-1.1 1.1h-1.8v-.95h1.6a.35.35 0 0 0 .35-.35v-.35a.35.35 0 0 0-.35-.35h-1.1v-.95h1.1a.35.35 0 0 0 .35-.35v-.4a.35.35 0 0 0-.35-.35h-1.6z",
  },
  4: { width: 3, d: "h1v2.1h1v-2.1h1v5h-1v-1.95h-2z" },
} as const satisfies Record<string, { width: number; d: string }>;

type Letter = keyof typeof LETTERS;

/** Each format Pierre lacks, by token, in the shape of Pierre's own. */
export const FILE_FORMAT_ICONS: Readonly<Record<FileFormatToken, FileIconDrawing>> = {
  pdf: labeledPage("red", ["P", "D", "F"]),
  docx: labeledPage("blue", ["D", "O", "C"]),
  xlsx: labeledPage("green", ["X", "L", "S"]),
  pptx: labeledPage("orange", ["P", "P", "T"]),
  csv: labeledPage("teal", ["C", "S", "V"]),
  png: labeledPage("pink", ["P", "N", "G"]),
  jpg: labeledPage("pink", ["J", "P", "G"]),
  gif: labeledPage("pink", ["G", "I", "F"]),
  mp4: labeledPage("grape", ["M", "P", 4]),
  mov: labeledPage("grape", ["M", "O", "V"]),
  video: {
    color: "grape",
    paths: [
      PAGE,
      {
        d: `${FOLD}M6 8.4v4.2a.5.5 0 0 0 .76.43l3.5-2.1a.5.5 0 0 0 0-.86l-3.5-2.1A.5.5 0 0 0 6 8.4z`,
      },
    ],
  },
  mp3: labeledPage("cyan", ["M", "P", 3]),
  wav: labeledPage("cyan", ["W", "A", "V"]),
  audio: {
    color: "cyan",
    paths: [
      PAGE,
      {
        d: `${FOLD}M4.5 9.5a.5.5 0 0 1 1 0v2a.5.5 0 0 1-1 0zM6.5 8a.5.5 0 0 1 1 0v5a.5.5 0 0 1-1 0zM8.5 9a.5.5 0 0 1 1 0v3a.5.5 0 0 1-1 0zM10.5 10a.5.5 0 0 1 1 0v1a.5.5 0 0 1-1 0z`,
      },
    ],
  },
  email: {
    color: "blue",
    paths: [
      {
        d: "M1 6l6.5 3.75a1 1 0 0 0 1 0L15 6v5.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 1 11.5z",
        opacity: 0.4,
      },
      { d: "M3.5 2h9A2.5 2.5 0 0 1 15 4.5v.35L8 8.9 1 4.85V4.5A2.5 2.5 0 0 1 3.5 2z" },
    ],
  },
  calendar: {
    color: "red",
    paths: [
      { d: "M2 7h12v5.5a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 2 12.5z", opacity: 0.4 },
      {
        d: "M5 1a.5.5 0 0 1 .5.5V2h5v-.5a.5.5 0 0 1 1 0V2A2.5 2.5 0 0 1 14 4.5V6H2V4.5A2.5 2.5 0 0 1 4.5 2v-.5A.5.5 0 0 1 5 1zM4.5 8.5h2v2h-2zM9.5 11.5h2v2h-2z",
      },
    ],
  },
};

/** Pierre's page with the format's letters cut out of a solid label across its lower half. */
function labeledPage(
  color: FileIconDrawing["color"],
  letters: ReadonlyArray<Letter>,
): FileIconDrawing {
  const width = letters.reduce<number>(
    (total, letter) => total + LETTERS[letter].width,
    LETTER_GAP * (letters.length - 1),
  );
  let x = 8 - width / 2;
  const cutouts = letters.map((letter) => {
    const start = `M${Number(x.toFixed(2))} ${LETTER_TOP}`;
    x += LETTERS[letter].width + LETTER_GAP;
    return `${start}${LETTERS[letter].d}`;
  });
  return {
    color,
    paths: [PAGE_ABOVE_LABEL, { d: FOLD }, { d: `${LABEL}${cutouts.join("")}`, evenOdd: true }],
  };
}
