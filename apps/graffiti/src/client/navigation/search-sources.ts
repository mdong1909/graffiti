import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { formatMemberAccess } from "@graffiti/shared/constants/teams-translations.ts";
import { defaultProfileColor } from "@graffiti/shared/people/profile-color.ts";
import type { SearchResultBase } from "@graffiti/shared/shell/search/source.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { matchesSearch } from "@graffiti/shared/utils/search-match.ts";
import type { BadgeTone } from "@graffiti/ui/Badge";
import type { MarkColor } from "@graffiti/ui/Mark";
import type { IdentityPerson } from "@graffiti/ui/people/identity";
import { FilePdfIcon, ImageIcon, StorefrontIcon, UserIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { useFateClient } from "react-fate";

import { FILE_SEARCH_LIMIT, ZFoundFilesSchema } from "~/tools/files/search-results";
import { fileSearchRequest, FileSearchView } from "~/tools/files/views";
import { formatPersonPath } from "~/tools/people/paths";
import { PeoplePageView, peopleRequest, PersonRowView } from "~/tools/people/views";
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
  /** For a person, drawn in the icon's place. */
  person?: IdentityPerson;
};

type FateClient = ReturnType<typeof useFateClient>;

type Found = { total: number; results: Array<SearchResult> };

export type SearchSource = {
  id: "files" | "people" | "vendors";
  filters: ReadonlyArray<string>;
};

const FILES_SOURCE: SearchSource = { id: "files", filters: [] };

const PEOPLE_SOURCE: SearchSource = { id: "people", filters: [] };

const VENDORS_SOURCE: SearchSource = { id: "vendors", filters: [] };

/** People and vendors come first: a few names, over the files that may be about them. */
export const getSearchSources = (access: MemberAccess | null) =>
  access === null
    ? []
    : [
        PEOPLE_SOURCE,
        ...(hasPermission(access, "vendors.view") ? [VENDORS_SOURCE] : []),
        FILES_SOURCE,
      ];

export const searchSource = async (fate: FateClient, { id }: SearchSource, query: string) =>
  await SEARCHES[id](fate, query);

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

  return { total, results };
};

/** The estate has few enough people to match them here. */
const searchPeople = async (fate: FateClient, query: string): Promise<Found> => {
  const { people: page } = await fate.request(peopleRequest());

  if (!page) {
    throw new Error("The people search didn't answer");
  }

  const { data } = await fate.readView(PeoplePageView, page);
  const people = await Promise.all(
    data.people.items.map(async ({ node }) => (await fate.readView(PersonRowView, node)).data),
  );

  const results: Array<SearchResult> = people
    .filter(({ name, email }) => matchesSearch(query, [name, email]))
    .map((person) => ({
      id: `person-${person.id}`,
      title: person.name,
      subtitle: formatMemberAccess(person),
      href: formatPersonPath(person.id),
      group: "People",
      icon: UserIcon,
      color: "blue",
      person: {
        id: String(person.id),
        name: person.name,
        photo: formatAvatarUrl(person.avatarImageId),
        color: defaultProfileColor(String(person.id)),
      },
    }));

  return { total: results.length, results };
};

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

const SEARCHES: Record<SearchSource["id"], (fate: FateClient, query: string) => Promise<Found>> = {
  files: searchFiles,
  people: searchPeople,
  vendors: searchVendors,
};
