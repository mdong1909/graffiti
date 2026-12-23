import { fbs } from "fbtee";
/**
 * Folding text to a skeleton, so two strings that look alike compare equal (after UTS #39,
 * "confusable detection", with a curated table rather than the full data file), and finding the
 * characters that make a string look like something it isn't.
 */

/**
 * Characters that pass for a Latin letter, by what they pass for. Fullwidth forms, mathematical
 * letters, ligatures and accents are folded by NFKD before this table is consulted.
 */
const LOOKS_LIKE: ReadonlyArray<readonly [string, string]> = [
  // Cyrillic
  ["а", "a"],
  ["в", "b"],
  ["е", "e"],
  ["ё", "e"],
  ["һ", "h"],
  ["Һ", "H"],
  ["і", "i"],
  ["ї", "i"],
  ["ј", "j"],
  ["к", "k"],
  ["ӏ", "l"],
  ["м", "m"],
  ["н", "h"],
  ["о", "o"],
  ["р", "p"],
  ["ԛ", "q"],
  ["Ԛ", "Q"],
  ["с", "c"],
  ["ѕ", "s"],
  ["т", "t"],
  ["у", "y"],
  ["ү", "y"],
  ["ѵ", "v"],
  ["ԝ", "w"],
  ["х", "x"],
  ["ԁ", "d"],
  ["Ԁ", "D"],
  ["Ԝ", "W"],
  ["Ү", "Y"],
  ["Ѵ", "V"],
  ["А", "A"],
  ["В", "B"],
  ["Е", "E"],
  ["Н", "H"],
  ["І", "I"],
  ["Ј", "J"],
  ["К", "K"],
  ["М", "M"],
  ["О", "O"],
  ["Р", "P"],
  ["С", "C"],
  ["Ѕ", "S"],
  ["Т", "T"],
  ["У", "Y"],
  ["Х", "X"],
  // Greek
  ["α", "a"],
  ["ϲ", "c"],
  ["ϳ", "j"],
  ["Ϲ", "C"],
  ["ε", "e"],
  ["ι", "i"],
  ["κ", "k"],
  ["ν", "v"],
  ["ο", "o"],
  ["ρ", "p"],
  ["τ", "t"],
  ["υ", "u"],
  ["χ", "x"],
  ["Α", "A"],
  ["Β", "B"],
  ["Ε", "E"],
  ["Ζ", "Z"],
  ["Η", "H"],
  ["Ι", "I"],
  ["Κ", "K"],
  ["Μ", "M"],
  ["Ν", "N"],
  ["Ο", "O"],
  ["Ρ", "P"],
  ["Τ", "T"],
  ["Υ", "Y"],
  ["Χ", "X"],
  // Armenian
  ["հ", "h"],
  ["ո", "n"],
  ["ս", "u"],
  ["օ", "o"],
  ["ց", "g"],
  ["զ", "q"],
  // Latin letters that aren't the plain ones
  ["ı", "i"],
  ["ȷ", "j"],
  ["ɑ", "a"],
  ["ɡ", "g"],
  ["ʟ", "l"],
  ["ɩ", "i"],
  ["ᴅ", "d"],
  ["ᴏ", "o"],
];

const LOOKALIKE_TABLE = new Map<string, string>(LOOKS_LIKE);

/**
 * The Latin letter `char` passes for, looked up as written and lowercased, so a capital the table
 * doesn't list is still caught by its small letter.
 */
function looksLike(char: string): string | undefined {
  return LOOKALIKE_TABLE.get(char) ?? LOOKALIKE_TABLE.get(char.toLowerCase());
}

/**
 * Characters that draw nothing or reorder what's around them: zero-width spaces and joiners,
 * bidirectional controls, the soft hyphen and the byte order mark. Never in a legitimate name.
 */
// The grapheme joiner and the two Khmer inherent vowels are combining marks, so they sit outside
// the class, where a combining mark can't attach to the character before it.
const HIDDEN =
  /\u034F|\u17B4|\u17B5|[\u00AD\u061C\u115F\u1160\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\u3164\uFEFF\uFFA0]/u;
const HIDDEN_GLOBAL = new RegExp(HIDDEN.source, "gu");

/** ASCII that reads as a letter, folded after lowercasing: `0` and `o`, and `1`, `i`, `l` and `|`. */
const ASCII_FOLDS = new Map<string, string>([
  ["0", "o"],
  ["1", "l"],
  ["i", "l"],
  ["|", "l"],
  ["5", "s"],
]);

/** Sequences that read as one letter at a glance. */
const SEQUENCE_FOLDS: ReadonlyArray<readonly [string, string]> = [
  ["rn", "m"],
  ["vv", "w"],
];

/**
 * A string folded so lookalikes compare equal: compatibility forms and accents folded,
 * lookalike letters mapped to Latin, lowercased, `0`/`o` and `1`/`i`/`l` merged, `rn` read as
 * `m`, and everything but letters and digits dropped. Letters the table doesn't know are kept as
 * they are, so a name can't hide one by having it vanish. Only for comparing; never shown.
 */
export function skeleton(text: string): string {
  let folded = text
    .normalize("NFKD")
    .replaceAll(HIDDEN_GLOBAL, "")
    .replaceAll(/\p{M}/gu, "")
    .replaceAll(/./gu, (char) => looksLike(char) ?? char)
    .toLowerCase()
    .replaceAll(/./gu, (char) => ASCII_FOLDS.get(char) ?? char);
  for (const [sequence, letter] of SEQUENCE_FOLDS) {
    folded = folded.replaceAll(sequence, letter);
  }
  return folded.replaceAll(/[^\p{L}\p{N}]/gu, "");
}

/**
 * The words of a string, each folded like `skeleton`, for matching a name inside another. Words
 * joined in camel case count as separate words, so "MyJira" has "Jira" in it.
 */
export function skeletonWords(text: string): Array<string> {
  return text
    .replaceAll(/(\p{Ll}|\p{N})(\p{Lu})/gu, "$1 $2")
    .replaceAll(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .map(skeleton)
    .filter((word) => word !== "");
}

/** Scripts with letters that pass for Latin ones; a name using any of them is a lookalike. */
export const LOOKALIKE_SCRIPTS: ReadonlySet<string> = new Set([
  "Greek",
  "Cyrillic",
  "Armenian",
  "Cherokee",
]);

const SCRIPTS: ReadonlyArray<readonly [string, RegExp]> = [
  ["Latin", /\p{Script=Latin}/u],
  ["Greek", /\p{Script=Greek}/u],
  ["Cyrillic", /\p{Script=Cyrillic}/u],
  ["Armenian", /\p{Script=Armenian}/u],
  ["Cherokee", /\p{Script=Cherokee}/u],
];

/** The script `char` belongs to, or null for one this module doesn't name. */
function scriptOf(char: string): string | null {
  return SCRIPTS.find(([, pattern]) => pattern.test(char))?.[0] ?? null;
}

function codePointLabel(char: string): string {
  const codePoint = char.codePointAt(0) ?? 0;
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}`;
}

/** A character that passes for a Latin letter, named for the reviewer. */
export interface Confusable {
  char: string;
  /** `U+0430`. */
  codePoint: string;
  script: string;
  looksLike: string;
}

/** Each distinct character in `text` that passes for a Latin letter, in order of appearance. */
export function confusableCharacters(text: string): Array<Confusable> {
  const seen = new Set<string>();
  const found: Array<Confusable> = [];
  for (const char of text.normalize("NFC")) {
    const latin = looksLike(char);
    if (latin && !seen.has(char)) {
      seen.add(char);
      found.push({
        char,
        codePoint: codePointLabel(char),
        script: scriptOf(char) ?? "Latin",
        looksLike: latin,
      });
    }
  }
  return found;
}

/** "Cyrillic а (U+0430), not Latin a". */
export function describeConfusable(confusable: Confusable): string {
  return fbs(
    [
      fbs.param("script", confusable.script),
      " ",
      fbs.param("letter", confusable.char),
      " (",
      fbs.param("codePoint", confusable.codePoint),
      "), not Latin ",
      fbs.param("latin", confusable.looksLike),
    ],
    "A letter from another script that passes for a Latin one, like: Cyrillic а (U+0430), not Latin a",
  );
}

/** A letter outside plain ASCII that folding doesn't turn into one, named for the reviewer. */
export interface ForeignLetter {
  char: string;
  /** `U+13B3`. */
  codePoint: string;
  /** `Cherokee`, or null for a script this module doesn't name. */
  script: string | null;
}

/**
 * Each distinct letter in `text` that isn't plain ASCII once compatibility forms and accents are
 * folded away (`ø`, `Ꮃ`, `ア`), in order of appearance. A plain-Latin name has none.
 */
export function foreignLetters(text: string): Array<ForeignLetter> {
  const seen = new Set<string>();
  const found: Array<ForeignLetter> = [];
  const folded = text.normalize("NFKD").replaceAll(/\p{M}/gu, "").normalize("NFC");
  for (const char of folded) {
    if (/\p{L}/u.test(char) && !/[A-Za-z]/.test(char) && !seen.has(char)) {
      seen.add(char);
      found.push({ char, codePoint: codePointLabel(char), script: scriptOf(char) });
    }
  }
  return found;
}

/** "Cherokee Ꮃ (U+13B3)", or "ア (U+30A2)" for a script this module doesn't name. */
export function describeForeignLetter(letter: ForeignLetter): string {
  return letter.script === null
    ? fbs(
        [fbs.param("letter", letter.char), " (", fbs.param("codePoint", letter.codePoint), ")"],
        "A letter that isn't plain Latin, from a script not named, like: ア (U+30A2)",
      )
    : fbs(
        [
          fbs.param("script", letter.script),
          " ",
          fbs.param("letter", letter.char),
          " (",
          fbs.param("codePoint", letter.codePoint),
          ")",
        ],
        "A letter that isn't plain Latin, with its script, like: Cherokee Ꮃ (U+13B3)",
      );
}

/** Each distinct invisible or reordering character in `text`, as `U+200B`. */
export function hiddenCharacters(text: string): Array<string> {
  const found = new Set<string>();
  for (const match of text.matchAll(HIDDEN_GLOBAL)) {
    found.add(codePointLabel(match[0]));
  }
  return [...found];
}

/** `text` without its invisible and reordering characters. */
export function withoutHidden(text: string): string {
  return text.replaceAll(HIDDEN_GLOBAL, "");
}

/**
 * Edits between two strings, counting a swap of two neighbors as one (optimal string alignment),
 * so "gravtiy" is one edit from "graffiti".
 */
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const columns = b.length + 1;
  const table: Array<Array<number>> = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: columns }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  const cell = (i: number, j: number): number => {
    const value = table[i]?.[j];
    if (value === undefined) {
      throw new Error(`editDistance read outside its table, at ${i}, ${j}.`);
    }
    return value;
  };
  for (const [i, row] of table.entries()) {
    if (i === 0) {
      continue;
    }
    for (let j = 1; j < columns; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(cell(i - 1, j) + 1, cell(i, j - 1) + 1, cell(i - 1, j - 1) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, cell(i - 2, j - 2) + 1);
      }
      row[j] = best;
    }
  }
  return cell(a.length, b.length);
}

/**
 * How many edits still count as the same name, by length: none under 4 characters (too many
 * short names are one letter apart), 1 under 8, 2 from there.
 */
export function nearThreshold(length: number): number {
  if (length < 4) {
    return 0;
  }
  return length < 8 ? 1 : 2;
}

/** Whether two skeletons are the same or near enough to pass for each other. */
export function nearSkeleton(a: string, b: string): boolean {
  if (a === "" || b === "") {
    return false;
  }
  return a === b || editDistance(a, b) <= nearThreshold(Math.min(a.length, b.length));
}
