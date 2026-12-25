import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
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

export default function EquipmentRoute({ today, ...page }: Props) {
  return (
    <AppFatePage {...page} record="equipment">
      {(mode) => <EquipmentContent mode={mode} today={today} />}
    </AppFatePage>
  );
}

type EquipmentContentProps = {
  mode: FatePageMode;
  today: string;
};

const EquipmentContent = ({ mode, today }: EquipmentContentProps) => {
  const { equipment } = usePageRequest(equipmentRequest(), { mode });
  const refetch = useRefetch(equipmentRequest());
  const page = useView(EquipmentPageView, equipment);
  const [items = []] = useListView(EquipmentListView, page?.equipment);
  const rows = useViews(
    EquipmentView,
    items.map(({ node }) => node),
  );

  return (
    <EquipmentPage
      equipment={rows}
      files={page?.linkableFiles ?? []}
      today={today}
      onAdded={async () => {
        await refetch();
      }}
    />
  );
};
