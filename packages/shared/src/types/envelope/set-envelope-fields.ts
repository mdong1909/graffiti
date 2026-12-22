import { z } from "zod";

import { EnvelopeType, FieldType } from "../../records/enums.ts";
import { ZFieldMetaSchema } from "../field-meta.ts";
import {
  refineFieldGroupIdAllowedForType,
  ZClampedFieldHeightSchema,
  ZClampedFieldPositionXSchema,
  ZClampedFieldPositionYSchema,
  ZClampedFieldWidthSchema,
  ZFieldExternalIdSchema,
  ZFieldGroupIdSchema,
} from "../field.ts";

export const ZSetEnvelopeFieldsRequestSchema = z.object({
  envelopeId: z.string(),
  envelopeType: z.nativeEnum(EnvelopeType),
  fields: z.array(
    // Todo: Envelopes - Use strict schema for types + field meta.
    z
      .object({
        id: z
          .string()
          .optional()
          .describe(
            "The id of the field. An id the envelope has no field for creates a field with that id; the editor makes it when the field is placed.",
          ),
        envelopeItemId: z.string().describe("The id of the envelope item to put the field on"),
        recipientId: z.number(),
        type: z.nativeEnum(FieldType),
        page: z
          .number()
          .min(1)
          .describe("The page number of the field on the envelope. Starts from 1."),
        positionX: ZClampedFieldPositionXSchema,
        positionY: ZClampedFieldPositionYSchema,
        width: ZClampedFieldWidthSchema,
        height: ZClampedFieldHeightSchema,
        fieldMeta: ZFieldMetaSchema,
        groupId: ZFieldGroupIdSchema,
        externalId: ZFieldExternalIdSchema,
      })
      .superRefine(refineFieldGroupIdAllowedForType),
  ),
});

export type TSetEnvelopeFieldsRequest = z.infer<typeof ZSetEnvelopeFieldsRequestSchema>;
