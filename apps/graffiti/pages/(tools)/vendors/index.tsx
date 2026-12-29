import { useHead } from "@void/react";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { PageClientProps } from "void/routes";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { NAVIGATED_PAGE } from "../../../src/shared/fate-page";
import { VendorsPage } from "../../../src/tools/vendors/vendors-page";
import {
  VendorListView,
  vendorsPageRequests,
  VendorsPageView,
  vendorsRequest,
  VendorView,
} from "../../../src/tools/vendors/views";
import type { Props } from "./index.server";

export const prefetch = vendorsPageRequests.prefetch();

export const clientProps: PageClientProps<"/vendors"> = () => NAVIGATED_PAGE;

export default function VendorsRoute(page: Props) {
  useHead({ title: "Vendors" });

  return (
    <AppFatePage {...page} record="vendors">
      {(mode) => <VendorsContent mode={mode} />}
    </AppFatePage>
  );
}

const VendorsContent = ({ mode }: { mode: FatePageMode }) => {
  const { vendors } = usePageRequest(vendorsRequest(), { mode });
  const refetch = useRefetch(vendorsRequest());
  const page = useView(VendorsPageView, vendors);
  const [items = []] = useListView(VendorListView, page?.vendors);
  const rows = useViews(
    VendorView,
    items.map(({ node }) => node),
  );

  // Null once the person's membership ended while the page was open.
  if (!page) {
    return null;
  }

  return (
    <VendorsPage
      vendors={rows}
      categories={page.categories}
      projects={page.projects}
      contractorVendorIds={page.contractorVendorIds}
      onChanged={async () => {
        await refetch();
      }}
    />
  );
};
