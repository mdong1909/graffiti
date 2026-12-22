import { DocumentStatus, DocumentVisibility } from "@graffiti/db/enums";
import type {
  SaveEnvelope,
  SavedEnvelope,
} from "@graffiti/lib/client-only/providers/envelope-editor-provider";
import { ZDocumentAuthOptionsSchema } from "@graffiti/lib/types/document-auth";
import { useCallback } from "react";
import { useFateClient, view } from "react-fate";
import { z } from "zod";

import type { Envelope } from "../../server/fate/server";
import { ZJsonTextSchema } from "../../shared/json-text";
import { unwrapMutation } from "../fate/unwrap-mutation";

const SavedEnvelopeView = view<Envelope>()({
  id: true,
  title: true,
  externalId: true,
  visibility: true,
  folderId: true,
  authOptions: true,
  status: true,
});

const ZSavedEnvelopeSchema = z.object({
  title: z.string(),
  externalId: z.string().nullable(),
  visibility: z.nativeEnum(DocumentVisibility),
  folderId: z.string().nullable(),
  authOptions: z.string(),
  status: z.nativeEnum(DocumentStatus),
});

/**
 * The editor's save through fate's `envelope.update`, in the team the editor runs in.
 */
export const useSaveEnvelope = (teamId: number): SaveEnvelope => {
  const fate = useFateClient();

  return useCallback(
    async (request) => {
      const saved = await unwrapMutation(
        fate.mutations.envelope.update({
          input: {
            teamId,
            envelopeId: request.envelopeId,
            data: request.data,
            meta: request.meta,
          },
          view: SavedEnvelopeView,
        }),
      );

      return toSavedEnvelope(saved);
    },
    [fate, teamId],
  );
};

/**
 * The saved values in the editor's shape: `authOptions` parsed from JSON text.
 */
export const toSavedEnvelope = (value: unknown): SavedEnvelope => {
  const saved = ZSavedEnvelopeSchema.parse(value);

  return {
    title: saved.title,
    externalId: saved.externalId,
    visibility: saved.visibility,
    folderId: saved.folderId,
    authOptions: ZDocumentAuthOptionsSchema.parse(
      ZJsonTextSchema.catch(null).parse(saved.authOptions),
    ),
    status: saved.status,
  };
};
