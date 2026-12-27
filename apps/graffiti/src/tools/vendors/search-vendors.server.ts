import { tagTerms, requestedTags, resolveTag } from "@graffiti/shared/tags/vocabulary.ts";
import { matchesSearch } from "@graffiti/shared/utils/search-match.ts";
import { matchesVendor } from "@graffiti/shared/vendors/vendor.ts";
import { sortBy } from "remeda";

import { findVendorDetails } from "./find-vendors.server";
import { VENDOR_SEARCH_LIMIT } from "./search-results";
import type { FoundVendor } from "./search-results";

type SearchVendorsOptions = {
  estateId: number;
  /** Every word has to be in one of its names, its UEN, a category or a contact. */
  words: string;
  vocabulary?: Array<{ id: string; name: string; aliases: Array<string> }>;
};

/** The team's vendors that match: by name first, archived ones last. */
export const searchVendors = async ({ estateId, words, vocabulary }: SearchVendorsOptions) => {
  const vendors = await findVendorDetails(estateId);
  const keys = vocabulary ? requestedTags(words) : [];
  const selected = keys.map((key) => resolveTag(vocabulary ?? [], key)?.id);
  const terms = new Map(vocabulary?.map((tag) => [tag.id, tagTerms(tag)]));
  const found = sortBy(
    vendors.filter((vendor) =>
      selected.length
        ? selected.every((id) => vendor.categories.some((tag) => tag.id === id))
        : matchesVendor(
            {
              ...vendor,
              aliases: [
                ...vendor.aliases,
                ...vendor.categories.flatMap((tag) => terms.get(tag.id) ?? []),
              ],
            },
            words.split(/\s+/).filter(Boolean),
          ),
    ),
    ({ archivedOn }) => archivedOn !== null,
    ({ name }) => !matchesSearch(words, [name]),
  );

  return {
    assigned: new Map(found.map((v) => [v.id, v.categories.map((tag) => tag.id)])),
    identifiers: new Map(found.map((v) => [v.id, v.uen])),
    total: found.length,
    vendors: found
      .slice(0, vocabulary ? found.length : VENDOR_SEARCH_LIMIT)
      .map((vendor): FoundVendor => ({
        id: vendor.id,
        name: vendor.name,
        about: describeMatch(vendor, words),
        isArchived: vendor.archivedOn !== null,
      })),
  };
};

type Found = Awaited<ReturnType<typeof findVendorDetails>>[number];

const describeMatch = ({ name, uen, aliases, categories, contacts }: Found, words: string) => {
  const work = categories.map((category) => category.name).join(", ");

  if (matchesSearch(words, [name])) {
    return work;
  }

  const alias = aliases.find((each) => matchesSearch(words, [each]));

  if (alias !== undefined) {
    return `Also called ${alias}`;
  }

  if (uen !== null && matchesSearch(words, [uen])) {
    return `UEN ${uen}`;
  }

  const contact = contacts.find(({ name, email, phone }) =>
    matchesSearch(words, [name, email, phone]),
  );

  return contact ? [contact.name, contact.email || contact.phone].filter(Boolean).join(", ") : work;
};
