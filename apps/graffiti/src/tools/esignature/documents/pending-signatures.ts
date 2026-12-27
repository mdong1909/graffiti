import { ZJsonTextSchema } from "@graffiti/shared/utils/json-text.ts";
import { z } from "zod";

const ZPendingSignaturesSchema = z.array(
  z.object({
    envelopeId: z.string(),
    title: z.string(),
    recipientId: z.number(),
    recipientName: z.string(),
  }),
);

export type TPendingSignature = z.infer<typeof ZPendingSignaturesSchema>[number];

/**
 * The signatures open contracts still need, from a record's JSON text. Unreadable text lists none.
 */
export const parsePendingSignatures = (pendingSignatures: string): Array<TPendingSignature> =>
  ZJsonTextSchema.pipe(ZPendingSignaturesSchema).catch([]).parse(pendingSignatures);
