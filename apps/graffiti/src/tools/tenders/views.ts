import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type { Tender, TendersPage } from "../../server/fate/server";

export const TenderView = view<Tender>()({
  id: true,
  title: true,
  description: true,
  closesAt: true,
  isClosed: true,
  createdBy: true,
  bidCount: true,
  vendors: true,
  activity: true,
});

export const TenderListView = {
  items: {
    node: TenderView,
  },
} as const;

export const TendersPageView = view<TendersPage>()({
  id: true,
  tenders: TenderListView,
  vendorChoices: true,
});

export const tendersRequest = () =>
  ({
    tenders: {
      view: TendersPageView,
    },
  }) as const;

export const tendersPageRequests = definePageRequests(() => ({
  tenders: tendersRequest(),
}));

export type VendorChoice = TendersPage["vendorChoices"][number];

export type TenderRow = Pick<Tender, Exclude<keyof Tender, "__typename">>;
