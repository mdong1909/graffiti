/** A list the header's search can search while it's open, through a query parameter in its address. */
export type SearchedList = {
  path: string;
  param: string;
  /** What's in it, as in "Search people for “ana”". */
  name: string;
  /** What the words are looked for in. */
  hint: string;
};

export const ADMIN_LISTS = {
  documents: {
    path: "/admin/documents",
    param: "term",
    name: "documents",
    hint: "By title, recipient:123, team:123 or user:123",
  },
  users: {
    path: "/admin/users",
    param: "query",
    name: "people",
    hint: "By name or email",
  },
  teams: {
    path: "/admin/teams",
    param: "query",
    name: "teams",
    hint: "By name, URL, ID or owner’s email",
  },
  teamInsights: {
    path: "/admin/team-insights",
    param: "search",
    name: "team insights",
    hint: "By team name",
  },
  teamStats: {
    path: "/admin/team-stats",
    param: "query",
    name: "team stats",
    hint: "By team name, URL or ID",
  },
} satisfies Record<string, SearchedList>;

/** The list at this address, or null on any other page, one of the list's own rows included. */
export const findSearchedList = (path: string): SearchedList | null =>
  Object.values(ADMIN_LISTS).find((list) => list.path === path) ?? null;

/** The list from its first page, showing what matches. No words clears the search. Its filters and order stay. */
export const formatListSearchPath = (
  { path, param }: SearchedList,
  words: string,
  current = new URLSearchParams(),
) => {
  const query = new URLSearchParams(current);

  query.delete("page");

  if (words === "") {
    query.delete(param);
  } else {
    query.set(param, words);
  }

  return query.size === 0 ? path : `${path}?${query.toString()}`;
};
