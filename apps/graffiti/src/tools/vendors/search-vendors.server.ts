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
};

/** The team's vendors that match: by name first, archived ones last. */
export const searchVendors = async ({ estateId, words }: SearchVendorsOptions) => {
  const vendors = await findVendorDetails(estateId);
  const found = sortBy(
    vendors.filter((vendor) => matchesVendor(vendor, words.split(/\s+/).filter(Boolean))),
    ({ archivedOn }) => archivedOn !== null,
    ({ name }) => !matchesSearch(words, [name]),
  );

  return {
    total: found.length,
    vendors: found.slice(0, VENDOR_SEARCH_LIMIT).map((vendor): FoundVendor => ({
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
