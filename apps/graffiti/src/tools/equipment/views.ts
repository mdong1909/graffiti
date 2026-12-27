import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type { Equipment, EquipmentPage } from "../../server/fate/server";

export const EquipmentView = view<Equipment>()({
  id: true,
  name: true,
  icon: true,
  location: true,
  categories: true,
  vendor: true,
  vendorId: true,
  model: true,
  notes: true,
  count: true,
  retiredOn: true,
  items: true,
  files: true,
});

export const EquipmentListView = {
  items: {
    node: EquipmentView,
  },
} as const;

export const EquipmentPageView = view<EquipmentPage>()({
  id: true,
  today: true,
  equipment: EquipmentListView,
  linkableFiles: true,
  mapped: true,
  vendorNames: true,
  categories: true,
});

export const equipmentRequest = () =>
  ({
    equipment: {
      view: EquipmentPageView,
    },
  }) as const;

export const equipmentPageRequests = definePageRequests(() => ({
  equipment: equipmentRequest(),
}));
