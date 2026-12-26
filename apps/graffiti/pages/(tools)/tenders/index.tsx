import { useHead } from "@void/react";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { PageClientProps } from "void/routes";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { NAVIGATED_PAGE } from "../../../src/shared/fate-page";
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

export const clientProps: PageClientProps<"/tenders"> = () => NAVIGATED_PAGE;

export default function TendersPage(page: Props) {
  useHead({ title: "Tenders" });

  return (
    <AppFatePage {...page} record="tenders">
      {(mode) => <TendersContent mode={mode} />}
    </AppFatePage>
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
      vendorChoices={page?.vendorChoices ?? []}
      onChanged={async () => {
        await refetch();
      }}
    />
  );
};
