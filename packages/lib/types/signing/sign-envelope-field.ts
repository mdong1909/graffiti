import { FieldType } from '@graffiti/db/enums';
import { SignatureSchema } from '@graffiti/db/zod';
import { ZRecipientActionAuthSchema } from '@graffiti/lib/types/document-auth';
import { ZFieldSchema } from '@graffiti/lib/types/field';
import { z } from 'zod';

const ZSignEnvelopeFieldValue = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(FieldType.CHECKBOX),
    value: z.array(z.number()).describe('The indices of the selected options'),
  }),
  z.object({
    type: z.literal(FieldType.RADIO),
    value: z.number().nullable().describe('The index of the selected option'),
  }),
  z.object({
    type: z.literal(FieldType.NUMBER),
    value: z.string().nullable(),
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
    type: z.literal(FieldType.DROPDOWN),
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
  authOptions: ZRecipientActionAuthSchema.optional(),
});

export const ZSignEnvelopeFieldResponseSchema = z.object({
  signedFields: ZFieldSchema.extend({
    // Coerced so the browser reads the date back from the route's JSON.
    signature: SignatureSchema.extend({
      created: z.coerce.date(),
    }).nullish(),
  })
    .array()
    .describe(
      'Every field affected by the request. Contains the signed field plus any fields in the same group which were inserted or uninserted alongside it.',
    ),
});

export type TSignEnvelopeFieldRequest = z.infer<typeof ZSignEnvelopeFieldRequestSchema>;
export type TSignEnvelopeFieldValue = z.infer<typeof ZSignEnvelopeFieldValue>;
export type TSignEnvelopeFieldResponse = z.infer<typeof ZSignEnvelopeFieldResponseSchema>;
