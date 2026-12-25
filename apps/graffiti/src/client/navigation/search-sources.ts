import type { SearchFilterRef } from "@graffiti/shared/shell/search/scope.ts";
import type { SearchResponse, SearchResultBase } from "@graffiti/shared/shell/search/source.ts";
import type { TAdminSearchResultType } from "@graffiti/shared/types/admin/admin-search.ts";
import {
  ADMIN_SEARCH_MAX_QUERY_LENGTH,
  ZAdminSearchResponseSchema,
} from "@graffiti/shared/types/admin/admin-search.ts";
import type { BadgeTone } from "@graffiti/ui/Badge";
import type { MarkColor } from "@graffiti/ui/Mark";
import {
  ArrowRightIcon,
  BuildingsIcon,
  FilePdfIcon,
  FileTextIcon,
  UserIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { useFateClient } from "react-fate";
import type { z } from "zod";

import { FILE_SEARCH_LIMIT, ZFoundFilesSchema } from "~/tools/files/search-results";
import { fileSearchRequest, FileSearchView } from "~/tools/files/views";

import { ADMIN_LISTS, formatListSearchPath } from "./searched-lists";

export type SearchResult = SearchResultBase & {
  /** The heading it's listed under. */
  group: string;
  icon: Icon;
  color: MarkColor;
  status?: { label: string; tone: BadgeTone } | null;
};

type FateClient = ReturnType<typeof useFateClient>;

type SearchSource = {
  id: "files" | "admin";
  filters: ReadonlyArray<string>;
};

export const FILES_SOURCE: SearchSource = { id: "files", filters: [] };

/** The admin pages' people, estates and contracts. */
export const ADMIN_SOURCE: SearchSource = { id: "admin", filters: [] };

export const searchSource = async (
  fate: FateClient,
  source: SearchSource,
  query: string,
  _filter: SearchFilterRef | null,
  signal: AbortSignal,
): Promise<SearchResponse<SearchResult>> => ({
  status: "ok",
  results:
    source.id === "files" ? await searchFiles(fate, query) : await searchAdmin(query, signal),
});

const searchFiles = async (fate: FateClient, query: string): Promise<Array<SearchResult>> => {
  // Asked again each time: a file may have been added or signed since the same words were last typed.
  const { fileSearch } = await fate.request(fileSearchRequest(query), { mode: "network-only" });

  if (!fileSearch) {
    throw new Error("The file search didn't answer");
  }

  const { data } = await fate.readView(FileSearchView, fileSearch);
  const { total } = data;
  const files = ZFoundFilesSchema.parse(JSON.parse(data.files));
  const group =
    total > files.length ? `Files (the newest ${FILE_SEARCH_LIMIT} of ${total})` : "Files";

  return files.map(({ id, name, about, status, href }) => ({
    id,
    title: name,
    subtitle: about,
    href,
    group,
    icon: FilePdfIcon,
    color: "red",
    status,
  }));
};

const searchAdmin = async (query: string, signal: AbortSignal): Promise<Array<SearchResult>> => {
  if (!isAdminQuery(query)) {
    return [];
  }

  const { groups } = await getJson("/api/admin/search", query, signal, ZAdminSearchResponseSchema);

  return groups.flatMap(({ type, results }) => {
    const { label, icon, color, formatListPath } = ADMIN_GROUPS[type];
    const rows = results.map((result) => ({
      id: `${type}:${result.value}`,
      title: result.label,
      subtitle: result.sublabel,
      href: result.path,
      group: label,
      icon,
      color,
    }));

    // The list page takes it from there, so the cap is never a dead end.
    return results.length < ADMIN_RESULTS_LIMIT
      ? rows
      : [
          ...rows,
          {
            id: `${type}:all`,
            title: `View all in ${label.toLowerCase()}`,
            href: formatListPath(query),
            group: label,
            icon: ArrowRightIcon,
            color: "gray" as const,
          },
        ];
  });
};

/** Every table is searched, so it takes a few letters, or a number, which could be an id of any length. */
const isAdminQuery = (query: string) =>
  query.length <= ADMIN_SEARCH_MAX_QUERY_LENGTH && (query.length > 3 || /^\d+$/.test(query));

const getJson = async <Schema extends z.ZodType>(
  path: string,
  query: string,
  signal: AbortSignal,
  schema: Schema,
): Promise<z.output<Schema>> => {
  const response = await fetch(`${path}?${new URLSearchParams({ query }).toString()}`, { signal });

  if (!response.ok) {
    throw new Error(`${path} answered ${response.status}`);
  }

  return schema.parse(await response.json());
};

/** What the admin search returns of each kind. */
const ADMIN_RESULTS_LIMIT = 5;

type AdminGroup = {
  label: string;
  icon: Icon;
  color: MarkColor;
  formatListPath: (query: string) => string;
};

const ADMIN_GROUPS: Record<TAdminSearchResultType, AdminGroup> = {
  document: {
    label: "Admin contracts",
    icon: FileTextIcon,
    color: "gray",
    formatListPath: (query) => formatListSearchPath(ADMIN_LISTS.documents, query),
  },
  user: {
    label: "Admin users",
    icon: UserIcon,
    color: "blue",
    formatListPath: (query) => formatListSearchPath(ADMIN_LISTS.users, query),
  },
  team: {
    label: "Admin teams",
    icon: BuildingsIcon,
    color: "gray",
    formatListPath: (query) => formatListSearchPath(ADMIN_LISTS.teams, query),
  },
  recipient: {
    label: "Admin recipients",
    icon: UserIcon,
    color: "blue",
    formatListPath: (query) => formatListSearchPath(ADMIN_LISTS.documents, `recipient:${query}`),
  },
};
