import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { toDocumentPageEnvelope } from "./records";
import {
  DocumentPageEnvelopeView,
  EnvelopeItemListView,
  EnvelopeItemView,
  envelopeRequest,
  RecipientListView,
  RecipientView,
} from "./views";

/** A request for signatures with its signers, or null when the viewer has none with that id. Suspends while it loads. */
export const useDocumentEnvelope = (envelopeId: string, options?: { mode: FatePageMode }) => {
  const request = envelopeRequest(envelopeId);

  const { envelope: envelopeRef } = usePageRequest(request, options);
  const refetch = useRefetch(request);

  const envelopeRecord = useView(DocumentPageEnvelopeView, envelopeRef);
  const [recipientItems = []] = useListView(RecipientListView, envelopeRecord?.recipients);
  const recipients = useViews(
    RecipientView,
    recipientItems.map(({ node }) => node),
  );
  const [envelopeItemItems = []] = useListView(EnvelopeItemListView, envelopeRecord?.envelopeItems);
  const envelopeItems = useViews(
    EnvelopeItemView,
    envelopeItemItems.map(({ node }) => node),
  );

  return {
    envelope: envelopeRecord
      ? toDocumentPageEnvelope(envelopeRecord, recipients, [...envelopeItems])
      : null,
    refetch,
  };
};
