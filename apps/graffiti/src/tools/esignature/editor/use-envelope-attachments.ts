import { useCallback, useEffect, useState } from "react";
import { useFateClient, useListView, useView, useViews } from "react-fate";
import type { ViewRef } from "react-fate";

import {
  EnvelopeAttachmentListView,
  EnvelopeAttachmentsView,
  EnvelopeAttachmentView,
  envelopeAttachmentsRequest,
} from "../documents/views";

/**
 * An envelope's attachments as the viewer reads them in the team, loaded without suspending the screen around them.
 * `reload` reads them again after a write.
 */
export const useEnvelopeAttachments = (teamUrl: string, envelopeId: string) => {
  const fate = useFateClient();

  const [envelopeRef, setEnvelopeRef] = useState<ViewRef<"Envelope"> | null>(null);

  const reload = useCallback(
    () =>
      fate
        .request(envelopeAttachmentsRequest(teamUrl, envelopeId), {
          mode: "network-only",
        })
        .then(({ envelope }) => {
          setEnvelopeRef(envelope);
        }),
    [fate, teamUrl, envelopeId],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  const envelope = useView(EnvelopeAttachmentsView, envelopeRef);
  const [items = []] = useListView(EnvelopeAttachmentListView, envelope?.attachments);
  const attachments = useViews(
    EnvelopeAttachmentView,
    items.map(({ node }) => node),
  );

  return [attachments, reload] as const;
};
