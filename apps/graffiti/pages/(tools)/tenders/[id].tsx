import { TimeProvider } from "@graffiti/ui/TimeProvider";
import { useView } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { PagePrefetchArgs } from "void/routes";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { GenericErrorLayout } from "../../../src/client/layouts/generic-error-layout";
import { TenderDetails } from "../../../src/tools/tenders/tender-details";
import { tenderPageRequests, tenderRequest, TenderView } from "../../../src/tools/tenders/views";
import type { Props } from "./[id].server";

export const prefetch = tenderPageRequests.prefetch<PagePrefetchArgs<{ id: string }>>(
  ({ params }) => params.id,
);

export default function TenderPage({ id, timeZone, renderedAt, ...page }: Props) {
  return (
    <TimeProvider clock={{ timeZone }} renderedAt={renderedAt}>
      <AppFatePage {...page} record={id}>
        {(mode) => <TenderContent id={id} mode={mode} />}
      </AppFatePage>
    </TimeProvider>
  );
}

const TenderContent = ({ id, mode }: { id: string; mode: FatePageMode }) => {
  const { tender: tenderRef } = usePageRequest(tenderRequest(id), { mode });
  const tender = useView(TenderView, tenderRef);

  return tender ? <TenderDetails tender={tender} /> : <GenericErrorLayout errorCode={404} />;
};
