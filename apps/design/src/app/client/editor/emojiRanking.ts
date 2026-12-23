import { matchTier } from "@graffiti/shared/search/rank.ts";

import { normalizeEmojiName } from "../../shared/emoji-name.ts";

/** What the ranking needs of a company emoji. */
export interface RankableEmoji {
  name: string;
  aliases: ReadonlyArray<string>;
  hidden?: boolean;
  /** Picks and copies, for breaking ties. */
  uses: number;
}

/**
 * The company emoji a `:` query finds, best first, ranked as search ranks results: by how well
 * the name or an alias matches (`matchTier`, so `cloud` finds `party-cloud` as a whole word),
 * then by how often it's used. Hidden emoji never show.
 */
export function rankEmoji<Emoji extends RankableEmoji>(
  emoji: ReadonlyArray<Emoji>,
  query: string,
  limit: number,
): Array<Emoji> {
  const q = normalizeEmojiName(query);
  if (!q) {
    return [];
  }
  return emoji
    .flatMap((entry) => {
      if (entry.hidden) {
        return [];
      }
      const names = [entry.name, ...entry.aliases];
      if (!names.some((name) => name.includes(q))) {
        return [];
      }
      return [{ entry, tier: Math.min(...names.map((name) => matchTier(name, q))) }];
    })
    .sort((a, b) => a.tier - b.tier || b.entry.uses - a.entry.uses)
    .slice(0, limit)
    .map(({ entry }) => entry);
}

/** Something the `:` menu offers, by every name it answers to. */
export interface ShortcodeCandidate<Item> {
  item: Item;
  names: ReadonlyArray<string>;
}

/** A candidate a query found, and the name it was found by. */
export interface ShortcodeMatch<Item> {
  item: Item;
  name: string;
}

/**
 * What a `:` query finds across kinds (company emoji, emoji, icons), best first: ranked by how
 * well a name matches (`matchTier`), and within a tier by the order of `kinds`, then by each
 * kind's own order, so a company emoji comes before an emoji or icon that matches as well.
 */
export function rankShortcodes<Item>(
  kinds: ReadonlyArray<ReadonlyArray<ShortcodeCandidate<Item>>>,
  query: string,
  limit: number,
): Array<ShortcodeMatch<Item>> {
  const q = normalizeEmojiName(query);
  if (!q) {
    return [];
  }
  return kinds
    .flatMap((candidates) =>
      candidates.flatMap(({ item, names }) => {
        let best: { name: string; tier: number } | null = null;
        for (const name of names) {
          if (!name.includes(q)) {
            continue;
          }
          const tier = matchTier(name, q);
          if (!best || tier < best.tier) {
            best = { name, tier };
          }
        }
        return best ? [{ item, ...best }] : [];
      }),
    )
    .sort((a, b) => a.tier - b.tier)
    .slice(0, limit)
    .map(({ item, name }) => ({ item, name }));
}
