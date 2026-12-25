import { TimeProvider } from "@graffiti/ui/TimeProvider";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { TenderList } from "../../../src/tools/tenders/tender-list";
import {
  TenderListView,
  tendersPageRequests,
  tendersRequest,
  TendersPageView,
  TenderView,
} from "../../../src/tools/tenders/views";
import type { Props } from "./index.server";

export const prefetch = tendersPageRequests.prefetch();

export default function TendersPage({ timeZone, renderedAt, ...page }: Props) {
  return (
    <TimeProvider clock={{ timeZone }} renderedAt={renderedAt}>
      <AppFatePage {...page} record="tenders">
        {(mode) => <TendersContent mode={mode} />}
      </AppFatePage>
    </TimeProvider>
  );
}

const TendersContent = ({ mode }: { mode: FatePageMode }) => {
  const { tenders } = usePageRequest(tendersRequest(), { mode });
  const refetch = useRefetch(tendersRequest());
  const page = useView(TendersPageView, tenders);
  const [items = []] = useListView(TenderListView, page?.tenders);
  const rows = useViews(
    TenderView,
    items.map(({ node }) => node),
  );

  return (
    <TenderList
      tenders={rows}
      onChanged={async () => {
        await refetch();
      }}
    />
  );
};
