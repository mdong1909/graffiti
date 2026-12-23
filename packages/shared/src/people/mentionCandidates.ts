import type { ReactNode } from "react";

/**
 * Who a typed `@` offers, ranked the same way in every app: each app hands over its groups in the
 * order they rank (the people you mentioned recently, then the place's people: a project's members,
 * your team), and anyone typed is matched against all of them, so the people you work with come
 * before everyone else. Pure, so a picker that isn't a component (an editor's `search`) ranks
 * through it too; components read the app's groups with `useMentionCandidates`.
 */
import { foldText, matchTier } from "../search/rank.ts";

/** Anyone a mention can name: their ID in the app and their name. */
export interface MentionPerson {
  id: string;
  name: string;
}

/** One group of people an app offers first, in the order its groups rank. */
export interface MentionCandidateGroup<P extends MentionPerson = MentionPerson> {
  /** Its heading in the picker: "Recent", "In this project", "Your team". */
  label: string;
  people: ReadonlyArray<{ person: P; reason?: ReactNode | undefined }>;
}

/** A person a picker offers, with the group they're offered in and why. */
export interface MentionCandidate<P extends MentionPerson = MentionPerson> {
  person: P;
  /** The heading of the group they're in. */
  group: string;
  /** Why they're there, at the row's end: their role, "Your manager", when they were mentioned. */
  reason?: ReactNode | undefined;
}

/** How many people a picker offers at once. */
export const MENTION_CANDIDATE_LIMIT = 8;

/** `matchTier`'s answer when the name doesn't match; here, a match on the starts of its words. */
const WORD_STARTS_TIER = 6;

/** Whether `query` is made of the starts of `name`'s words, in order: "smck", "sitamet", "jd". */
function matchesWordStarts(name: string, query: string): boolean {
  const words = foldText(name)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const consume = (from: number, word: number): boolean => {
    if (from === query.length) {
      return true;
    }
    for (let next = word; next < words.length; next++) {
      const text = words[next] ?? "";
      for (let length = Math.min(text.length, query.length - from); length > 0; length--) {
        if (query.startsWith(text.slice(0, length), from) && consume(from + length, next + 1)) {
          return true;
        }
      }
    }
    return false;
  };
  return query.length >= 2 && consume(0, 0);
}

/**
 * How well someone matches `query`, best first (`matchTier`'s scale), or null when they don't: by
 * name, by ID as a prefix, or by the starts of the name's words. Everyone matches a blank query.
 */
export function mentionMatch(person: MentionPerson, query: string): number | null {
  const q = foldText(query.trim());
  if (!q) {
    return WORD_STARTS_TIER;
  }
  const compact = q.replaceAll(/\s+/g, "");
  const id = foldText(person.id);
  if (id === compact) {
    return 0;
  }
  const byName = matchTier(person.name, q);
  const tier = id.startsWith(compact) ? Math.min(byName, 2) : byName;
  if (tier < WORD_STARTS_TIER) {
    return tier;
  }
  return matchesWordStarts(person.name, compact) ? WORD_STARTS_TIER : null;
}

/**
 * The people `groups` offer for `query`, each once, in the first group that has them. With nothing
 * typed, the groups in order. Typed, an exact name or ID first, then by group, then how well
 * they match, then their place in the group.
 */
export function rankMentionCandidates<P extends MentionPerson>(
  query: string,
  groups: ReadonlyArray<MentionCandidateGroup<P>>,
  limit = MENTION_CANDIDATE_LIMIT,
): Array<MentionCandidate<P>> {
  const seen = new Set<string>();
  const ranked = groups.flatMap((group, groupIndex) =>
    group.people.flatMap(({ person, reason }, index) => {
      if (seen.has(person.id)) {
        return [];
      }
      seen.add(person.id);
      const tier = mentionMatch(person, query);
      return tier === null
        ? []
        : [{ candidate: { person, group: group.label, reason }, tier, groupIndex, index }];
    }),
  );
  return ranked
    .sort(
      (a, b) =>
        Number(b.tier === 0) - Number(a.tier === 0) ||
        a.groupIndex - b.groupIndex ||
        a.tier - b.tier ||
        a.index - b.index,
    )
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}
