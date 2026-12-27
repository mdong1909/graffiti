import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type { Vendor, VendorSearch, VendorsPage } from "../../server/fate/server";

export const VendorView = view<Vendor>()({
  id: true,
  name: true,
  uen: true,
  logoImageId: true,
  aliases: true,
  archivedOn: true,
  categories: true,
  contacts: true,
  history: true,
  bidUen: true,
  canDelete: true,
});

export const VendorListView = {
  items: {
    node: VendorView,
  },
} as const;

export const VendorsPageView = view<VendorsPage>()({
  id: true,
  vendors: VendorListView,
  categories: true,
});

export const vendorsRequest = () =>
  ({
    vendors: {
      view: VendorsPageView,
    },
  }) as const;

export const VendorSearchView = view<VendorSearch>()({
  id: true,
  total: true,
  vendors: true,
});

/** The header's search. */
export const vendorSearchRequest = (query: string) =>
  ({
    vendorSearch: {
      args: {
        query,
      },
      view: VendorSearchView,
    },
  }) as const;

export const vendorsPageRequests = definePageRequests(() => ({
  vendors: vendorsRequest(),
}));
