import type { SearchResponse } from "../../shared/search.ts";
import type { RemoteSearchSource } from "../../tools/registry.ts";
import { searchSource } from "../search/useRemoteSearch.ts";
import { getPeopleCircle } from "./circleStore.ts";
import { localGroups, mergeGroups } from "./typeaheadResults.ts";
import type { TypeaheadGroup } from "./typeaheadResults.ts";

export interface PeopleTypeahead {
  /** The circle's matches, at once, closest first. */
  local: Array<TypeaheadGroup>;
  /** Every source's answer with the circle's rows kept in front, once the server answers. */
  remote: Promise<Array<TypeaheadGroup>>;
}

/**
 * People and teams for `query` from the viewer's circle straight away, and from `sources` once
 * they answer, merged so the circle's rows keep their places. Search and the editor's pickers
 * both ask through here. `wait` holds the server request back while someone is still typing,
 * resolving false when the query has moved on.
 */
export function peopleTypeahead(
  query: string,
  sources: ReadonlyArray<RemoteSearchSource>,
  wait: () => Promise<boolean> = () => Promise.resolve(true),
): PeopleTypeahead {
  const local = localGroups(getPeopleCircle(), sources, query);
  const remote = wait().then(async (current) => {
    if (!current) {
      return local;
    }
    const groups = await Promise.all(
      sources.flatMap((source) =>
        query.length < source.minQueryLength
          ? []
          : [
              searchSource(source, query)
                .catch((): SearchResponse => ({ status: "ok", results: [] }))
                .then((response) => ({ source, response })),
            ],
      ),
    );
    return mergeGroups(local, groups);
  });
  return { local, remote };
}
