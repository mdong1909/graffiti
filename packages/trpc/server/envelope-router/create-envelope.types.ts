import { EnvelopeType } from '@graffiti/db/enums';
import { ZDocumentAccessAuthTypesSchema, ZDocumentActionAuthTypesSchema } from '@graffiti/lib/types/document-auth';
import { ZDocumentFormValuesSchema } from '@graffiti/lib/types/document-form-values';
import { ZDocumentMetaCreateSchema } from '@graffiti/lib/types/document-meta';
import { ZEnvelopeAttachmentTypeSchema } from '@graffiti/lib/types/envelope-attachment';
import {
  refineFieldGroupIdAllowedForType,
  ZClampedFieldHeightSchema,
  ZClampedFieldPositionXSchema,
  ZClampedFieldPositionYSchema,
  ZClampedFieldWidthSchema,
  ZFieldExternalIdSchema,
  ZFieldGroupIdSchema,
  ZFieldPageNumberSchema,
} from '@graffiti/lib/types/field';
import { ZEnvelopeFieldAndMetaSchema } from '@graffiti/lib/types/field-meta';
import { zEmail } from '@graffiti/lib/utils/zod';
import { z } from 'zod';
import { zfd } from 'zod-form-data';

import { zfdFile, zodFormData } from '../../utils/zod-form-data';
import { ZDocumentExternalIdSchema, ZDocumentTitleSchema, ZDocumentVisibilitySchema } from '../document-router/schema';
import { ZCreateEnvelopeRecipientSchema } from './envelope-recipients/create-envelope-recipients.types';

export const ZCreateEnvelopePayloadSchema = z.object({
  title: ZDocumentTitleSchema,
  type: z.nativeEnum(EnvelopeType),
  delegatedDocumentOwner: zEmail().describe('The email of the user who will own the document.').optional(),
  externalId: ZDocumentExternalIdSchema.optional(),
  visibility: ZDocumentVisibilitySchema.optional(),
  globalAccessAuth: z.array(ZDocumentAccessAuthTypesSchema).optional(),
  globalActionAuth: z.array(ZDocumentActionAuthTypesSchema).optional(),
  formValues: ZDocumentFormValuesSchema.optional(),
  folderId: z
    .string()
    .describe(
      'The ID of the folder to create the document in. If not provided, the document will be created in the root folder.',
    )
    .optional(),
  recipients: z
    .array(
      ZCreateEnvelopeRecipientSchema.extend({
        fields: ZEnvelopeFieldAndMetaSchema.and(
          z.object({
            identifier: z
              .union([z.string(), z.number().int().min(0)])
              .describe(
                'Either the filename or the zero-based index of the file that was uploaded to attach the field to.',
              )
              .optional(),
            page: ZFieldPageNumberSchema,
            positionX: ZClampedFieldPositionXSchema,
            positionY: ZClampedFieldPositionYSchema,
            width: ZClampedFieldWidthSchema,
            height: ZClampedFieldHeightSchema,
            groupId: ZFieldGroupIdSchema,
            externalId: ZFieldExternalIdSchema,
          }),
        )
          .superRefine(refineFieldGroupIdAllowedForType)
          .array()
          .optional(),
      }),
    )
    .optional(),
  meta: ZDocumentMetaCreateSchema.optional(),
  attachments: z
    .array(
      z.object({
        label: z.string().min(1, 'Label is required'),
        data: z.string().url('Must be a valid URL'),
        type: ZEnvelopeAttachmentTypeSchema.optional().default('link'),
      }),
    )
    .optional(),
});

export const ZCreateEnvelopeRequestSchema = zodFormData({
  payload: zfd.json(ZCreateEnvelopePayloadSchema),
  files: zfd.repeatableOfType(zfdFile()),
});

export const ZCreateEnvelopeResponseSchema = z.object({
  id: z.string(),
});

// What a caller sends, before the schema fills in defaults such as a field's `overflow`.
export type TCreateEnvelopePayload = z.input<typeof ZCreateEnvelopePayloadSchema>;
export type TCreateEnvelopeRequest = z.infer<typeof ZCreateEnvelopeRequestSchema>;
export type TCreateEnvelopeResponse = z.infer<typeof ZCreateEnvelopeResponseSchema>;
