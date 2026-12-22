import { SYSTEM_PROMPT } from "@graffiti/server/ai/envelope/detect-recipients/prompt.ts";
import { generateStructured } from "@graffiti/server/ai/model.ts";
import type { ModelMessage, ModelPart, RunModel } from "@graffiti/server/ai/model.ts";
import type { TDetectedRecipientSchema } from "@graffiti/shared/ai/detect-recipients/schema.ts";
import { ZDetectedRecipientsSchema } from "@graffiti/shared/ai/detect-recipients/schema.ts";
import type { PageImage } from "@graffiti/shared/ai/page-images.ts";
import { PAGE_IMAGE_MIME_TYPE } from "@graffiti/shared/ai/page-images.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { chunk, sortBy } from "remeda";

import { getEnvelopeById } from "../documents/get-envelope-by-id.server";

const MAX_PAGES_PER_CHUNK = 10;

const createImageContentParts = (images: Array<Uint8Array>) => {
  return images.map<ModelPart>((image) => ({
    type: "image",
    mimeType: PAGE_IMAGE_MIME_TYPE,
    data: image,
  }));
};

type DetectRecipientsProgress = {
  pagesProcessed: number;
  totalPages: number;
  recipientsDetected: number;
};

export type DetectRecipientsFromEnvelopeOptions = {
  envelopeId: string;
  userId: number;
  teamId: number;
  pageImages: Array<PageImage>;
  runModel: RunModel;
  onProgress?: (progress: DetectRecipientsProgress) => void;
};

export const detectRecipientsFromEnvelope = async ({
  envelopeId,
  userId,
  teamId,
  pageImages,
  runModel,
  onProgress,
}: DetectRecipientsFromEnvelopeOptions) => {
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

  if (envelope.status === DocumentStatus.COMPLETED) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Cannot detect recipients for a completed envelope",
    });
  }

  let allRecipients: Array<TDetectedRecipientSchema> = [];

  for (const item of envelope.envelopeItems) {
    const itemPageImages = pageImages.filter((pageImage) => pageImage.envelopeItemId === item.id);

    if (itemPageImages.length === 0) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "Page images are missing for an envelope item",
      });
    }

    const recipients = await detectRecipientsFromPageImages({
      pageImages: itemPageImages,
      runModel,
      onProgress,
    });

    allRecipients = mergeRecipients(allRecipients, recipients);
  }

  return allRecipients;
};

export type DetectRecipientsFromPageImagesOptions = {
  pageImages: Array<PageImage>;
  runModel: RunModel;
  onProgress?: (progress: DetectRecipientsProgress) => void;
};

const detectRecipientsFromPageImages = async ({
  pageImages,
  runModel,
  onProgress,
}: DetectRecipientsFromPageImagesOptions) => {
  if (pageImages.length === 0) {
    return [];
  }

  const images = sortBy(pageImages, (pageImage) => pageImage.pageNumber).map((p) => p.image);

  return await detectRecipientsFromImages({ images, runModel, onProgress });
};

type DetectRecipientsFromImagesOptions = {
  images: Array<Uint8Array>;
  runModel: RunModel;
  onProgress?: (progress: DetectRecipientsProgress) => void;
};

const formatDetectedRecipients = (recipients: Array<TDetectedRecipientSchema>) => {
  if (recipients.length === 0) {
    return "";
  }

  const formatted = recipients
    .map((r, i) => `${i + 1}. ${r.name || "(no name)"} - ${r.email || "(no email)"} - ${r.role}`)
    .join("\n");

  return `\n\nRecipients detected so far:\n${formatted}`;
};

const isDuplicateRecipient = (
  recipient: TDetectedRecipientSchema,
  existing: TDetectedRecipientSchema,
) => {
  if (recipient.email && existing.email) {
    return recipient.email.toLowerCase() === existing.email.toLowerCase();
  }

  if (recipient.name && existing.name) {
    return recipient.name.toLowerCase() === existing.name.toLowerCase();
  }

  return false;
};

const mergeRecipients = (
  existingRecipients: Array<TDetectedRecipientSchema>,
  newRecipients: Array<TDetectedRecipientSchema>,
) => {
  const merged = [...existingRecipients];

  for (const recipient of newRecipients) {
    const isDuplicate = merged.some((existing) => isDuplicateRecipient(recipient, existing));

    if (!isDuplicate) {
      merged.push(recipient);
    }
  }

  return merged;
};

const buildPromptText = (options: {
  chunkIndex: number;
  totalChunks: number;
  totalPages: number;
  startPage: number;
  endPage: number;
  detectedRecipients: Array<TDetectedRecipientSchema>;
}) => {
  const { chunkIndex, totalChunks, totalPages, startPage, endPage, detectedRecipients } = options;

  const isFirstChunk = chunkIndex === 0;
  const isSingleChunk = totalChunks === 1;
  const batchNumber = chunkIndex + 1;
  const previouslyFoundText = formatDetectedRecipients(detectedRecipients);

  if (isSingleChunk) {
    return `Please analyze these ${totalPages} document page(s) and detect all recipients. Submit all detected recipients using the tool.`;
  }

  if (isFirstChunk) {
    return `This is a ${totalPages}-page document. I'll show you the pages in batches of ${MAX_PAGES_PER_CHUNK}.

Here are pages ${startPage}-${endPage} (batch ${batchNumber} of ${totalChunks}).

Please analyze these pages and submit any recipients you find using the tool. I will show you the remaining pages after.`;
  }

  return `Here are pages ${startPage}-${endPage} (batch ${batchNumber} of ${totalChunks}).${previouslyFoundText}

Please analyze these pages and submit any NEW recipients you find (not already listed above) using the tool.`;
};

const detectRecipientsFromImages = async ({
  images,
  runModel,
  onProgress,
}: DetectRecipientsFromImagesOptions) => {
  const imageChunks = chunk(images, MAX_PAGES_PER_CHUNK);

  const totalChunks = imageChunks.length;
  const totalPages = images.length;

  const messages: Array<ModelMessage> = [];
  let allRecipients: Array<TDetectedRecipientSchema> = [];

  for (const [chunkIndex, currentChunk] of imageChunks.entries()) {
    const startPage = chunkIndex * MAX_PAGES_PER_CHUNK + 1;
    const endPage = startPage + currentChunk.length - 1;

    const promptText = buildPromptText({
      chunkIndex,
      totalChunks,
      totalPages,
      startPage,
      endPage,
      detectedRecipients: allRecipients,
    });

    // Add user message with images for this chunk
    messages.push({
      role: "user",
      parts: [
        {
          type: "text",
          text: promptText,
        },
        ...createImageContentParts(currentChunk),
      ],
    });

    const result = await generateStructured({
      runModel,
      system: SYSTEM_PROMPT,
      schema: ZDetectedRecipientsSchema,
      messages,
      temperature: 0.5,
    });

    const newRecipients = result.recipients;

    // Merge new recipients into our accumulated list (handles duplicates)
    allRecipients = mergeRecipients(allRecipients, newRecipients);

    // Report progress (endPage represents pages processed so far)
    onProgress?.({
      pagesProcessed: endPage,
      totalPages,
      recipientsDetected: allRecipients.length,
    });

    // Add assistant response as context for next iteration
    messages.push({
      role: "model",
      parts: [{ type: "text", text: `Detected recipients: ${JSON.stringify(allRecipients)}` }],
    });
  }

  return allRecipients;
};
