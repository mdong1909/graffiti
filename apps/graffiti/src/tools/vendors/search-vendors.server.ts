import { findRequestedTags, tagTerms, requestedTags } from "@graffiti/shared/tags/vocabulary.ts";
import { matchesSearch } from "@graffiti/shared/utils/search-match.ts";
import { matchesVendor } from "@graffiti/shared/vendors/vendor.ts";
import { sortBy } from "remeda";

import { findVendorDetails } from "./find-vendors.server";

type SearchVendorsOptions = {
  estateId: number;
  /** Every word has to be in one of its names, its UEN, a tag or a contact. */
  words: string;
  /** The estate's tags. */
  vocabulary: Array<{ id: string; name: string; aliases: Array<string> }>;
};

/** The team's vendors that match: by name first, archived ones last. */
export const searchVendors = async ({ estateId, words, vocabulary }: SearchVendorsOptions) => {
  const vendors = await findVendorDetails(estateId);
  const selected = findRequestedTags(vocabulary, requestedTags(words));
  const terms = new Map(vocabulary.map((tag) => [tag.id, tagTerms(tag)]));
  const found = sortBy(
    vendors.filter((vendor) =>
      selected.length
        ? selected.every((tags) =>
            tags.some(({ id }) => vendor.categories.some((tag) => tag.id === id)),
          )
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
    vendors: found.map((vendor) => ({
      id: vendor.id,
      name: vendor.name,
      /** What it does, or what matched when its name didn't. */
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
