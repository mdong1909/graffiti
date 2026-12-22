import { DocumentStatus, DocumentVisibility } from "@graffiti/shared/records/enums.ts";
import { ZDocumentAuthOptionsSchema } from "@graffiti/shared/types/document-auth.ts";
import type { SaveEnvelope, SavedEnvelope } from "@graffiti/ui/providers/envelope-editor-provider";
import { useCallback } from "react";
import { useFateClient, view } from "react-fate";
import { z } from "zod";

import { unwrapMutation } from "../../../client/fate/unwrap-mutation";
import type { Envelope } from "../../../server/fate/server";
import { ZJsonTextSchema } from "../documents/json-text";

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
