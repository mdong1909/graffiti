import { z } from "zod";

import { getShownStatus } from "../../../tools/files/file-status";
import type { AiReader } from "../ai-reader";
import { describeFile, findAiFiles } from "../describe-file";
import { answerText, describePage } from "../write-answer";

const ZDaySchema = z.iso.date();

export const ZListFilesInputSchema = z.object({
  tag: z.string().trim().min(1).max(100).optional().describe("The name of a tag, or part of it."),
  vendor: z.string().trim().min(1).max(100).optional().describe("A vendor's name, or part of it."),
  status: z
    .enum(["draft", "pending", "signed", "rejected", "cancelled", "none"])
    .optional()
    .describe(
      'How its signing stands: "pending" waits for signatures, "none" was never for signing.',
    ),
  added_from: ZDaySchema.optional().describe("Added on this day or later, as YYYY-MM-DD."),
  added_to: ZDaySchema.optional().describe("Added on this day or earlier, as YYYY-MM-DD."),
  page: z.number().int().min(1).max(1000).default(1),
});

const PER_PAGE = 25;

export const listFiles = async (
  reader: AiReader,
  {
    tag,
    vendor,
    status,
    added_from: from,
    added_to: to,
    page,
  }: z.infer<typeof ZListFilesInputSchema>,
) => {
  const found = (await findAiFiles(reader)).filter(
    (file) =>
      (tag === undefined || file.categories.some((name) => has(name, tag))) &&
      (vendor === undefined ||
        [file.vendor, file.broker].some((name) => has(name ?? "", vendor))) &&
      (status === undefined || (getShownStatus(file)?.label.toLowerCase() ?? "none") === status) &&
      (from === undefined || file.addedOn >= from) &&
      (to === undefined || file.addedOn <= to),
  );

  return answerText(
    describePage({ page, perPage: PER_PAGE, total: found.length }),
    ...found.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((file) => `\n${describeFile(file)}`),
  );
};

const has = (text: string, part: string) => text.toLowerCase().includes(part.toLowerCase());
