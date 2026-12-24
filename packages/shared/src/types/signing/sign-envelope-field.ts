import { z } from "zod";

import { FieldType } from "../../records/enums.ts";
import { SignatureSchema } from "../../records/rows.ts";
import { ZFieldSchema } from "../field.ts";

const ZSignEnvelopeFieldValue = z.discriminatedUnion("type", [
  z.object({
    type: z.literal(FieldType.CHECKBOX),
    value: z.array(z.number()).describe("The indices of the selected options"),
  }),
  z.object({
    type: z.literal(FieldType.EMAIL),
    value: z.string().nullable(),
  }),
  z.object({
    type: z.literal(FieldType.NAME),
    value: z.string().nullable(),
  }),
  z.object({
    type: z.literal(FieldType.INITIALS),
    value: z.string().nullable(),
  }),
  z.object({
    type: z.literal(FieldType.TEXT),
    value: z.string().nullable(),
  }),
  z.object({
    type: z.literal(FieldType.DATE),
    value: z.boolean(),
  }),
  z.object({
    type: z.literal(FieldType.SIGNATURE),
    value: z.string().nullable(),
  }),
]);

/**
 * The body of `POST /api/sign/:token/field`; the recipient's token is in the path.
 */
export const ZSignEnvelopeFieldRequestSchema = z.object({
  fieldId: z.string().min(1),
  fieldValue: ZSignEnvelopeFieldValue,
});

export const ZSignEnvelopeFieldResponseSchema = z.object({
  signedField: ZFieldSchema.extend({
    // Coerced so the browser reads the date back from the route's JSON.
    signature: SignatureSchema.extend({
      created: z.coerce.date(),
    }).nullish(),
  }).describe("The field the request changed."),
});

export type TSignEnvelopeFieldRequest = z.infer<typeof ZSignEnvelopeFieldRequestSchema>;
export type TSignEnvelopeFieldValue = z.infer<typeof ZSignEnvelopeFieldValue>;
export type TSignEnvelopeFieldResponse = z.infer<typeof ZSignEnvelopeFieldResponseSchema>;
