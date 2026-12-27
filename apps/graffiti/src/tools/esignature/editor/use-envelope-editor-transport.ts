import {
  parseFieldsSave,
  parseRecipientsSave,
  toEditorEnvelope,
} from "@graffiti/shared/utils/editor-envelope-record.ts";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../../client/fate/unwrap-mutation";
import { EnvelopeIdView } from "../documents/views";
import type { EnvelopeEditorTransport } from "./envelope-editor-provider";
import { useSaveEnvelope } from "./use-save-envelope";
import {
  EditorEnvelopeView,
  FieldsSaveView,
  RecipientsSaveView,
  editorEnvelopeRequest,
} from "./views";

/**
 * The editor's loads and saves through fate, in the team the editor runs in. No save is optimistic: the editor's
 * own store already shows the change.
 */
export const useEnvelopeEditorTransport = (estateId: number): EnvelopeEditorTransport => {
  const fate = useFateClient();
  const saveEnvelope = useSaveEnvelope(estateId);

  return {
    saveEnvelope,
    setRecipients: async (request) => {
      const saved = await unwrapMutation(
        fate.mutations.envelope.setRecipients({
          input: {
            ...request,
            estateId,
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
            estateId,
          },
          view: FieldsSaveView,
        }),
      );

      return parseFieldsSave(saved);
    },
    renameEnvelopeItem: async (request) => {
      await unwrapMutation(
        fate.mutations.envelope.renameItem({
          input: {
            ...request,
            estateId,
          },
          view: EnvelopeIdView,
        }),
      );
    },
    loadEnvelope: async (envelopeId) => {
      const { envelope } = await fate.request(editorEnvelopeRequest(envelopeId), {
        mode: "network-only",
      });

      if (!envelope) {
        return null;
      }

      const { data } = await fate.readView(EditorEnvelopeView, envelope);

      return toEditorEnvelope(data);
    },
  };
};
