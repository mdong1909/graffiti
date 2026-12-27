import { useHead } from "@void/react";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { PageClientProps } from "void/routes";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { NAVIGATED_PAGE } from "../../../src/shared/fate-page";
import { EquipmentPage } from "../../../src/tools/equipment/equipment-page";
import {
  EquipmentListView,
  equipmentPageRequests,
  EquipmentPageView,
  equipmentRequest,
  EquipmentView,
} from "../../../src/tools/equipment/views";
import type { Props } from "./index.server";

export const prefetch = equipmentPageRequests.prefetch();

export const clientProps: PageClientProps<"/equipment"> = () => NAVIGATED_PAGE;

export default function EquipmentRoute(page: Props) {
  useHead({ title: "Equipment" });

  return (
    <AppFatePage {...page} record="equipment">
      {(mode) => <EquipmentContent mode={mode} />}
    </AppFatePage>
  );
}

const EquipmentContent = ({ mode }: { mode: FatePageMode }) => {
  const { equipment } = usePageRequest(equipmentRequest(), { mode });
  const refetch = useRefetch(equipmentRequest());
  const page = useView(EquipmentPageView, equipment);
  const [items = []] = useListView(EquipmentListView, page?.equipment);
  const rows = useViews(
    EquipmentView,
    items.map(({ node }) => node),
  );

  // Null once the person's membership ended while the page was open.
  if (!page) {
    return null;
  }

  return (
    <EquipmentPage
      equipment={rows}
      files={page.linkableFiles}
      vendors={page.vendorNames}
      categories={page.categories}
      mapped={page.mapped}
      today={page.today}
      onAdded={async () => {
        await refetch();
      }}
    />
  );
};
