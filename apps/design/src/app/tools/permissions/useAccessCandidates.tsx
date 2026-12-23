import type { AccessHolder } from "@graffiti/shared/access.ts";
import { useDebouncedValue } from "@mantine/hooks";
import { fbs } from "fbtee";
import { useEffect, useState } from "react";

import { personWithoutRecord } from "../../client/identity/person.ts";
import { PersonAvatar } from "../../client/identity/PersonAvatar.tsx";
import { TeamMark } from "../../client/identity/TeamMark.tsx";
import { searchSource } from "../../client/search/useRemoteSearch.ts";
import type { SearchResult } from "../../shared/search.ts";
import { getRemoteSearchSource } from "../registry.ts";

const DEBOUNCE_MS = 150;

/** The search sources Manage access adds from, people before teams. */
const SOURCES = ["people", "teams"];

/** A search result as someone Manage access can add, or null for anything else. */
function holderOf(result: SearchResult): AccessHolder | null {
  const { entity } = result;
  if (entity?.type === "user") {
    return {
      key: `person:${entity.email.toLowerCase()}`,
      name: result.title,
      line: entity.email,
      mark: (
        // An option to pick, so the photo mustn't be a link.
        <PersonAvatar
          person={personWithoutRecord({ name: result.title, email: entity.email })}
          size={32}
          linked={false}
        />
      ),
    };
  }
  if (entity?.type === "team" && entity.slug) {
    return {
      key: `team:${entity.slug.toLowerCase()}`,
      name: result.title,
      line: entity.lead
        ? fbs(
            ["Team led by ", fbs.param("lead", entity.lead.name)],
            "Line under a team in the people picker for an access list, naming its lead",
          )
        : fbs("Team", "Line under a team with no lead in the people picker for an access list"),
      mark: <TeamMark team={{ name: result.title, slug: entity.slug }} size={32} />,
    };
  }
  return null;
}

/**
 * The people and teams Manage access's add field finds for `query`, from Graffiti's search, as
 * the search box finds them.
 */
export function useAccessCandidates(query: string): Array<AccessHolder> {
  const [debounced] = useDebouncedValue(query.trim(), DEBOUNCE_MS);
  // What was found, and for which query, so a shorter or newer query shows nothing stale.
  const [answer, setAnswer] = useState<{ query: string; found: Array<AccessHolder> }>({
    query: "",
    found: [],
  });
  useEffect(() => {
    const sources = SOURCES.flatMap((id) => {
      const source = getRemoteSearchSource(id);
      return source && debounced.length >= source.minQueryLength ? [source] : [];
    });
    if (sources.length === 0) {
      return;
    }
    const controller = new AbortController();
    void Promise.all(
      sources.map((source) =>
        searchSource(source, debounced, controller.signal).then(
          (response) => (response.status === "ok" ? response.results : []),
          () => [],
        ),
      ),
    ).then((groups) => {
      if (!controller.signal.aborted) {
        const found = groups.flat().flatMap((result) => holderOf(result) ?? []);
        setAnswer({ query: debounced, found });
      }
    });
    return () => controller.abort();
  }, [debounced]);
  return answer.query === debounced ? answer.found : [];
}
