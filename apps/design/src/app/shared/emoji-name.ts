/**
 * Company emoji names: what people type between colons, `:ship-it:`. The rules are Google Chat's
 * for its own custom emoji, so a name that works here works there too. Plain functions, for the
 * browser and the worker.
 */

export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 32;
/** Aliases an emoji also answers to, besides its own name. */
export const MAX_ALIASES = 5;

const NAME = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

/** `:Ship-It:` and ` ship-it ` both mean `ship-it`. */
export function normalizeEmojiName(input: string): string {
  return input
    .trim()
    .replaceAll(/^:+|:+$/g, "")
    .toLowerCase();
}

/**
 * What's wrong with `name` as an emoji name, in a sentence for the form, or `null` when the
 * format is fine. Whether it's taken, or a built-in emoji's name, is checked on the server.
 */
export function emojiNameProblem(name: string): string | null {
  if (name.length === 0) {
    return "Give it a name.";
  }
  if (name.length < MIN_NAME_LENGTH || name.length > MAX_NAME_LENGTH) {
    return `Use ${MIN_NAME_LENGTH} to ${MAX_NAME_LENGTH} characters.`;
  }
  if (!NAME.test(name)) {
    return "Use lowercase letters and numbers, with a single hyphen or underscore between words.";
  }
  if (!/[a-z]/.test(name)) {
    return "Include at least one letter.";
  }
  return null;
}

/** True when `name` could name an emoji, as far as its format goes. */
export function isEmojiName(name: string): boolean {
  return emojiNameProblem(name) === null;
}

/** A name for an uploaded file, from its file name: `Party Parrot (1).gif` → `party-parrot-1`. */
export function emojiNameFromFile(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, MAX_NAME_LENGTH)
    .replace(/-+$/, "");
}

/** `:name:` written as a profile emoji or a picker's pick, or `null` for anything else. */
export function parseShortcode(value: string): string | null {
  const name = /^:([a-z0-9_-]+):$/.exec(value)?.[1];
  return name !== undefined && isEmojiName(name) ? name : null;
}
