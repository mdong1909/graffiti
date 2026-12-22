import {
  parseContentsSave,
  parseFieldsSave,
  parseRecipientsSave,
  toEditorEnvelope,
} from "@graffiti/shared/utils/editor-envelope-record.ts";
import type { EnvelopeEditorTransport } from "@graffiti/ui/providers/envelope-editor-provider";
import { useMemo } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../../client/fate/unwrap-mutation";
import { EnvelopeIdView } from "../documents/views";
import { useSaveEnvelope } from "./use-save-envelope";
import {
  ContentsSaveView,
  EditorEnvelopeView,
  editorEnvelopeRequest,
  FieldsSaveView,
  RecipientsSaveView,
} from "./views";

/**
 * The editor's loads and saves through fate, in the team the editor runs in. No save is optimistic: the editor's
 * own store already shows the change.
 */
export const useEnvelopeEditorTransport = ({
  teamId,
  teamUrl,
}: {
  teamId: number;
  teamUrl: string;
}): EnvelopeEditorTransport => {
  const fate = useFateClient();
  const saveEnvelope = useSaveEnvelope(teamId);

  return useMemo(
    () => ({
      saveEnvelope,
      setRecipients: async (request) => {
        const saved = await unwrapMutation(
          fate.mutations.envelope.setRecipients({
            input: {
              ...request,
              teamId,
            },
            view: RecipientsSaveView,
          }),
        );

        return parseRecipientsSave(saved);
      },
      setFields: async (request) => {
        const saved = await unwrapMutation(
          fate.mutations.envelope.setFields({
            input: {
              ...request,
              teamId,
            },
            view: FieldsSaveView,
          }),
        );

        return parseFieldsSave(saved);
      },
      setContents: async (request) => {
        const saved = await unwrapMutation(
          fate.mutations.envelope.setContents({
            input: {
              ...request,
              teamId,
            },
            view: ContentsSaveView,
          }),
        );

        return parseContentsSave(saved);
      },
      updateEnvelopeItems: async (request) => {
        await unwrapMutation(
          fate.mutations.envelope.updateItems({
            input: {
              ...request,
              teamId,
            },
            view: EnvelopeIdView,
          }),
        );
      },
      loadEnvelope: async (envelopeId) => {
        const { envelope } = await fate.request(editorEnvelopeRequest(teamUrl, envelopeId), {
          mode: "network-only",
        });

        if (!envelope) {
          return null;
        }

        const { data } = await fate.readView(EditorEnvelopeView, envelope);

        return toEditorEnvelope(data);
      },
    }),
    [fate, saveEnvelope, teamId, teamUrl],
  );
};
