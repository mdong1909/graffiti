import {
  buildExistingFieldsMessage,
  buildRecipientContextMessage,
  normalizeDetectedField,
  resolveRecipientFromKey,
} from "@graffiti/server/ai/envelope/detect-fields/helpers.ts";
import { SYSTEM_PROMPT } from "@graffiti/server/ai/envelope/detect-fields/prompt.ts";
import { generateStructured } from "@graffiti/server/ai/model.ts";
import type { ModelMessage, RunModel } from "@graffiti/server/ai/model.ts";
import { ZSubmitDetectedFieldsInputSchema } from "@graffiti/shared/ai/detect-fields/schema.ts";
import type {
  NormalizedFieldWithContext,
  NormalizedFieldWithPage,
  RecipientContext,
} from "@graffiti/shared/ai/detect-fields/types.ts";
import type { PageImage } from "@graffiti/shared/ai/page-images.ts";
import { PAGE_IMAGE_MIME_TYPE } from "@graffiti/shared/ai/page-images.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import { eq } from "drizzle-orm";
import pMap from "p-map";

import { db } from "../../../../db/client";
import { fields as fieldsTable } from "../../../../db/schema/index";
import { createEnvelopeRecipients } from "../documents/create-envelope-recipients.server";
import { getEnvelopeById } from "../documents/get-envelope-by-id.server";

export type DetectFieldsFromEnvelopeOptions = {
  context?: string;
  envelopeId: string;
  userId: number;
  teamId: number;
  pageImages: Array<PageImage>;
  runModel: RunModel;
  onProgress?: (progress: DetectFieldsProgress) => void;
};

export const detectFieldsFromEnvelope = async ({
  context,
  envelopeId,
  userId,
  teamId,
  pageImages,
  runModel,
  onProgress,
}: DetectFieldsFromEnvelopeOptions) => {
  const envelope = await getEnvelopeById({
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    userId,
    teamId,
    type: null,
    permission: "esignature.send",
  });

  if (envelope.status !== DocumentStatus.DRAFT) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Cannot detect fields for a non-draft envelope",
    });
  }

  // Extract recipients for field assignment context
  const recipients: Array<RecipientContext> = envelope.recipients.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
  }));

  const allFields: Array<NormalizedFieldWithContext> = [];

  for (const item of envelope.envelopeItems) {
    const existingFields = await db.query.fields.findMany({
      where: eq(fieldsTable.envelopeItemId, item.id),
    });

    const itemPageImages = pageImages.filter((pageImage) => pageImage.envelopeItemId === item.id);

    if (itemPageImages.length === 0) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "Page images are missing for an envelope item",
      });
    }

    const fields = await detectFieldsFromPageImages({
      pageImages: itemPageImages,
      existingFields,
      recipients,
      context,
      runModel,
      onProgress,
    });

    // Resolve recipientKey to actual recipient and add context
    const fieldsWithContext = await Promise.all(
      fields.map(async (field) => {
        const { recipientKey, ...fieldWithoutKey } = field;

        let resolvedRecipient = resolveRecipientFromKey(recipientKey, recipients);

        // If no recipients exist, create a blank recipient
        if (!resolvedRecipient) {
          const { recipients: createdRecipients } = await createEnvelopeRecipients({
            id: {
              id: envelope.id,
              type: "envelopeId",
            },
            recipients: [
              {
                name: "",
                email: "",
                role: RecipientRole.SIGNER,
              },
            ],
            userId,
            teamId,
          });

          resolvedRecipient = createdRecipients[0];
        }

        return {
          ...fieldWithoutKey,
          envelopeItemId: item.id,
          recipientId: resolvedRecipient.id,
        };
      }),
    );

    allFields.push(...fieldsWithContext);
  }

  return allFields;
};

type DetectFieldsProgress = {
  pagesProcessed: number;
  totalPages: number;
  fieldsDetected: number;
};

export type DetectFieldsFromPageImagesOptions = {
  pageImages: Array<PageImage>;
  recipients?: Array<RecipientContext>;
  existingFields?: Array<Field>;
  context?: string;
  runModel: RunModel;
  onProgress?: (progress: DetectFieldsProgress) => void;
};

const detectFieldsFromPageImages = async ({
  pageImages,
  recipients = [],
  existingFields = [],
  context,
  runModel,
  onProgress,
}: DetectFieldsFromPageImagesOptions) => {
  if (pageImages.length === 0) {
    return [];
  }

  let pagesProcessed = 0;
  let totalFieldsDetected = 0;

  const results = await pMap(
    pageImages,
    async (page) => {
      // Get existing fields for this page
      const fieldsOnPage = existingFields.filter((f) => f.page === page.pageNumber);

      const rawFields = await detectFieldsFromPage({
        image: page.image,
        pageNumber: page.pageNumber,
        existingFields: fieldsOnPage,
        recipients,
        context,
        runModel,
      });

      // Convert bounding boxes to normalized positions and add page number
      const normalizedFields = rawFields.map((field): NormalizedFieldWithPage => ({
        ...normalizeDetectedField(field),
        pageNumber: page.pageNumber,
      }));

      // Update progress
      pagesProcessed += 1;
      totalFieldsDetected += normalizedFields.length;

      onProgress?.({
        pagesProcessed,
        totalPages: pageImages.length,
        fieldsDetected: totalFieldsDetected,
      });

      return normalizedFields;
    },
    { concurrency: 5 },
  );

  return results.flat();
};

type DetectFieldsFromPageOptions = {
  image: Uint8Array;
  pageNumber: number;
  existingFields: Array<Field>;
  recipients: Array<RecipientContext>;
  context?: string;
  runModel: RunModel;
};

const detectFieldsFromPage = async ({
  image,
  pageNumber,
  existingFields,
  recipients,
  context,
  runModel,
}: DetectFieldsFromPageOptions) => {
  const messages: Array<ModelMessage> = [
    {
      role: "user",
      parts: [{ type: "text", text: buildRecipientContextMessage(recipients) }],
    },
  ];

  if (context?.trim()) {
    messages.push({
      role: "user",
      parts: [{ type: "text", text: `Additional context about recipients:\n${context.trim()}` }],
    });
  }

  if (existingFields.length > 0) {
    messages.push({
      role: "user",
      parts: [{ type: "text", text: buildExistingFieldsMessage(existingFields) }],
    });
  }

  messages.push({
    role: "user",
    parts: [
      {
        type: "text",
        text: `Analyze this document page (page ${pageNumber}) and detect all empty fillable fields. Submit the fields as JSON. Remember: only detect EMPTY fields, exclude labels from bounding boxes, use 0-1000 normalized coordinates, and IGNORE the existing fields listed above.`,
      },
      {
        type: "image",
        mimeType: PAGE_IMAGE_MIME_TYPE,
        data: image,
      },
    ],
  });

  const result = await generateStructured({
    runModel,
    system: SYSTEM_PROMPT,
    schema: ZSubmitDetectedFieldsInputSchema,
    messages,
    temperature: 0.5,
    hasLowThinking: true,
  });

  return result.fields;
};
