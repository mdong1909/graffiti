/**
 * Where Graffiti serves Emojibase's emoji data from, its own origin rather than a CDN: the
 * `emojibase-data` package's English files, copied there at build time and served in dev by
 * `scripts/emojibase-plugin.ts`, one file per picker section (`emoji-sections.ts`). The version in
 * the path changes with the package, so browsers never keep an old copy.
 */
import emojibase from "emojibase-data/package.json" with { type: "json" };

export const EMOJIBASE_PATH = `/emojibase/${emojibase.version}`;
