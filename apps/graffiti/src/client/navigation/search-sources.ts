import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import type { SearchResultBase } from "@graffiti/shared/shell/search/source.ts";
import { formatTagQuery } from "@graffiti/shared/tags/vocabulary.ts";
import type { BadgeTone } from "@graffiti/ui/Badge";
import type { MarkColor } from "@graffiti/ui/Mark";
import { TagIcon, FilePdfIcon, ImageIcon, StorefrontIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { useFateClient } from "react-fate";
import { z } from "zod";

import { formatSearchPath } from "~/tools/files/paths";
import { FILE_SEARCH_LIMIT, ZFoundFilesSchema } from "~/tools/files/search-results";
import { fileSearchRequest, FileSearchView } from "~/tools/files/views";
import { formatVendorPath } from "~/tools/vendors/paths";
import { VENDOR_SEARCH_LIMIT } from "~/tools/vendors/search-results";
import vendorsTool from "~/tools/vendors/tool";
import { vendorSearchRequest, VendorSearchView } from "~/tools/vendors/views";

export type SearchResult = SearchResultBase & {
  /** The heading it's listed under. */
  group: string;
  icon: Icon;
  color: MarkColor;
  status?: { label: string; tone: BadgeTone } | null;
};

type FateClient = ReturnType<typeof useFateClient>;

type Found = { total: number; results: Array<SearchResult> };

type SearchSource = {
  id: "files" | "vendors";
  filters: ReadonlyArray<string>;
};

const FILES_SOURCE: SearchSource = { id: "files", filters: [] };

const VENDORS_SOURCE: SearchSource = { id: "vendors", filters: [] };

/** Vendors come first: a few names, over the files that may be about them. */
export const getSearchSources = (access: MemberAccess | null) =>
  access === null
    ? []
    : [...(hasPermission(access, "vendors.view") ? [VENDORS_SOURCE] : []), FILES_SOURCE];

export const searchSource = async (fate: FateClient, { id }: SearchSource, query: string) =>
  id === "vendors" ? await searchVendors(fate, query) : await searchFiles(fate, query);

const searchFiles = async (fate: FateClient, query: string): Promise<Found> => {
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

  const suggestions = data.tags.map((value) => {
    const { name, count } = ZTagResultSchema.parse(JSON.parse(value));
    return {
      id: "tag-" + name,
      title: name,
      subtitle: count + (count === 1 ? " file" : " files"),
      group: "Tags",
      href: formatSearchPath(formatTagQuery(name)),
      icon: TagIcon,
      color: "blue" as const,
    };
  });
  return { total, results: [...suggestions, ...results] };
};

const ZTagResultSchema = z.object({
  name: z.string(),
  count: z.number(),
});

const searchVendors = async (fate: FateClient, query: string): Promise<Found> => {
  const { vendorSearch } = await fate.request(vendorSearchRequest(query), { mode: "network-only" });

  if (!vendorSearch) {
    throw new Error("The vendor search didn't answer");
  }

  const { data } = await fate.readView(VendorSearchView, vendorSearch);
  const { total, vendors } = data;
  const group =
    total > vendors.length ? `Vendors (the best ${VENDOR_SEARCH_LIMIT} of ${total})` : "Vendors";

  const results: Array<SearchResult> = vendors.map(({ id, name, about, isArchived }) => ({
    id,
    title: name,
    subtitle: about,
    href: formatVendorPath(id),
    group,
    icon: StorefrontIcon,
    color: vendorsTool.color,
    status: isArchived ? { label: "Archived", tone: "neutral" } : null,
  }));

  return { total, results };
};
