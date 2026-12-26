import { formatMemberAccess } from "@graffiti/shared/constants/teams-translations.ts";
import { defaultProfileColor } from "@graffiti/shared/people/profile-color.ts";
import type { SearchResultBase } from "@graffiti/shared/shell/search/source.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { matchesSearch } from "@graffiti/shared/utils/search-match.ts";
import type { BadgeTone } from "@graffiti/ui/Badge";
import type { MarkColor } from "@graffiti/ui/Mark";
import type { IdentityPerson } from "@graffiti/ui/people/identity";
import { FilePdfIcon, ImageIcon, UserIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { useFateClient } from "react-fate";

import { FILE_SEARCH_LIMIT, ZFoundFilesSchema } from "~/tools/files/search-results";
import { fileSearchRequest, FileSearchView } from "~/tools/files/views";
import { formatPersonPath } from "~/tools/people/paths";
import { PeoplePageView, peopleRequest, PersonRowView } from "~/tools/people/views";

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

type SearchSource = {
  id: "files" | "people";
  filters: ReadonlyArray<string>;
};

export const FILES_SOURCE: SearchSource = { id: "files", filters: [] };
export const PEOPLE_SOURCE: SearchSource = { id: "people", filters: [] };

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

/** The estate has few enough people to match them here. */
export const searchPeople = async (
  fate: FateClient,
  query: string,
): Promise<Array<SearchResult>> => {
  const { people: page } = await fate.request(peopleRequest());

  if (!page) {
    throw new Error("The people search didn't answer");
  }

  const { data } = await fate.readView(PeoplePageView, page);
  const people = await Promise.all(
    data.people.items.map(async ({ node }) => (await fate.readView(PersonRowView, node)).data),
  );

  return people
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
};
