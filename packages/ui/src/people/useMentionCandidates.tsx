import {
  rankMentionCandidates,
  MENTION_CANDIDATE_LIMIT,
} from "@graffiti/shared/people/mentionCandidates.ts";
import type {
  MentionCandidate,
  MentionCandidateGroup,
} from "@graffiti/shared/people/mentionCandidates.ts";
import { createContext, use, useMemo } from "react";
import type { ReactNode } from "react";

import type { IdentityPerson } from "./identity.tsx";

/** A person a mention picker offers: who they are to `PersonAvatar` and `PersonName`, with an ID. */
export type MentionCandidatePerson = IdentityPerson & { id: string };

const MentionCandidatesContext = createContext<
  ReadonlyArray<MentionCandidateGroup<MentionCandidatePerson>>
>([]);

/**
 * The people a mention picker offers first, in the order they rank, for everything inside: an
 * app sets it where it knows them (a thread page, from the page's own requests), so a bare `@`
 * lists them with no wait. Keep `groups` the same array between renders (`useMemo`).
 *
 * ```tsx
 * <MentionCandidatesProvider groups={[{ label: "In this project", people: members }]}>
 *   <Composer />
 * </MentionCandidatesProvider>
 * ```
 */
export function MentionCandidatesProvider({
  groups,
  children,
}: {
  groups: ReadonlyArray<MentionCandidateGroup<MentionCandidatePerson>>;
  children: ReactNode;
}) {
  return <MentionCandidatesContext value={groups}>{children}</MentionCandidatesContext>;
}

/** Who `query` offers from the nearest `MentionCandidatesProvider`, ranked (`rankMentionCandidates`). */
export function useMentionCandidates(
  query: string,
  limit = MENTION_CANDIDATE_LIMIT,
): ReadonlyArray<MentionCandidate<MentionCandidatePerson>> {
  const groups = use(MentionCandidatesContext);
  return useMemo(() => rankMentionCandidates(query, groups, limit), [query, groups, limit]);
}
