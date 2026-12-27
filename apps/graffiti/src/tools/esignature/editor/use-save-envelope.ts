import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { ZDocumentAuthOptionsSchema } from "@graffiti/shared/types/document-auth.ts";
import { ZJsonTextSchema } from "@graffiti/shared/utils/json-text.ts";
import { useFateClient, view } from "react-fate";
import { z } from "zod";

import { unwrapMutation } from "../../../client/fate/unwrap-mutation";
import type { Envelope } from "../../../server/fate/server";
import type { SaveEnvelope, SavedEnvelope } from "./envelope-editor-provider";

const SavedEnvelopeView = view<Envelope>()({
  id: true,
  title: true,
  authOptions: true,
  status: true,
});

const ZSavedEnvelopeSchema = z.object({
  title: z.string(),
  authOptions: z.string(),
  status: z.nativeEnum(DocumentStatus),
});

/**
 * The editor's save through fate's `envelope.update`, in the team the editor runs in.
 */
export const useSaveEnvelope = (estateId: number): SaveEnvelope => {
  const fate = useFateClient();

  return async (request) => {
    const saved = await unwrapMutation(
      fate.mutations.envelope.update({
        input: {
          estateId,
          envelopeId: request.envelopeId,
          data: request.data,
          meta: request.meta,
        },
        view: SavedEnvelopeView,
      }),
    );

    return toSavedEnvelope(saved);
  };
};

/**
 * The saved values in the editor's shape: `authOptions` parsed from JSON text.
 */
export const toSavedEnvelope = (value: unknown): SavedEnvelope => {
  const saved = ZSavedEnvelopeSchema.parse(value);

  return {
    title: saved.title,
    authOptions: ZDocumentAuthOptionsSchema.parse(
      ZJsonTextSchema.catch(null).parse(saved.authOptions),
    ),
    status: saved.status,
  };
};
