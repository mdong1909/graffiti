import { mentionMatch } from "@graffiti/shared/people/mentionCandidates.ts";

import type { TypeaheadCandidate } from "./peopleCircle.ts";

/**
 * How well a candidate matches `query`, best first (`matchTier`'s scale), or null when it
 * doesn't: by name, by username or slug as a prefix, or by the starts of the name's words. The
 * same match every app's mention picker ranks with.
 */
export const candidateMatch: (candidate: TypeaheadCandidate, query: string) => number | null =
  mentionMatch;

/**
 * The candidates that match `query`, best first: an exact name or username, then by how close
 * they are to the viewer, then by how well they match, then the most recently opened. With
 * nothing typed, everyone, closest first.
 */
export function rankTypeahead<T extends TypeaheadCandidate>(
  query: string,
  candidates: ReadonlyArray<T>,
): Array<T> {
  return candidates
    .flatMap((candidate) => {
      const tier = candidateMatch(candidate, query);
      return tier === null ? [] : [{ candidate, tier }];
    })
    .sort(
      (a, b) =>
        Number(b.tier === 0) - Number(a.tier === 0) ||
        a.candidate.closeness - b.candidate.closeness ||
        a.tier - b.tier ||
        (a.candidate.recent ?? Infinity) - (b.candidate.recent ?? Infinity) ||
        a.candidate.name.localeCompare(b.candidate.name),
    )
    .map(({ candidate }) => candidate);
}
