import type { SearchResultBase } from "@graffiti/shared/shell/search/source.ts";
import type { BadgeTone } from "@graffiti/ui/Badge";
import type { MarkColor } from "@graffiti/ui/Mark";
import { FilePdfIcon, ImageIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { useFateClient } from "react-fate";

import { FILE_SEARCH_LIMIT, ZFoundFilesSchema } from "~/tools/files/search-results";
import { fileSearchRequest, FileSearchView } from "~/tools/files/views";

export type SearchResult = SearchResultBase & {
  /** The heading it's listed under. */
  group: string;
  icon: Icon;
  color: MarkColor;
  status?: { label: string; tone: BadgeTone } | null;
};

type FateClient = ReturnType<typeof useFateClient>;

type SearchSource = {
  id: "files";
  filters: ReadonlyArray<string>;
};

export const FILES_SOURCE: SearchSource = { id: "files", filters: [] };

export const searchFiles = async (
  fate: FateClient,
  query: string,
): Promise<{ total: number; results: Array<SearchResult> }> => {
  // Asked again each time: a file may have been added or signed since the same words were last typed.
  const { fileSearch } = await fate.request(fileSearchRequest(query), { mode: "network-only" });

  if (!fileSearch) {
    throw new Error("The file search didn't answer");
  }

  const { data } = await fate.readView(FileSearchView, fileSearch);
  const { total } = data;
  const files = ZFoundFilesSchema.parse(JSON.parse(data.files));
  const group =
    total > files.length ? `Files (the best ${FILE_SEARCH_LIMIT} of ${total})` : "Files";

  const results: Array<SearchResult> = files.map(({ id, name, about, isPhoto, status, href }) => ({
    id,
    title: name,
    subtitle: about,
    href,
    group,
    icon: isPhoto ? ImageIcon : FilePdfIcon,
    color: isPhoto ? "blue" : "red",
    status,
  }));

  return { total, results };
};
