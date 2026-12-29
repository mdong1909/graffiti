import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type { Vendor, VendorsPage } from "../../server/fate/server";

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
  access: true,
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
  projects: true,
  contractorVendorIds: true,
});

export const vendorsRequest = () =>
  ({
    vendors: {
      view: VendorsPageView,
    },
  }) as const;

export const vendorsPageRequests = definePageRequests(() => ({
  vendors: vendorsRequest(),
}));
