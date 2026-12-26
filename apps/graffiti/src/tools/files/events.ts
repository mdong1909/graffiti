import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";

const ZFileEventSchema = z.object({
  title: z.string(),
});

const ZFileCompressedSchema = ZFileEventSchema.extend({
  /** In bytes. */
  from: z.number(),
  to: z.number(),
});

const ZFileCategorizedSchema = ZFileEventSchema.extend({
  /** The names of the ones it was put in. */
  categories: z.array(z.string()),
  /** It may be in more, which only those who can say are shown. */
  isUnsure: z.boolean(),
});

export const filesEvents = defineToolEvents({
  permission: "files.view",
  thingType: "file",
  kinds: {
    "files.uploaded": defineEvent(
      ZFileEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} uploaded ${LINE_TARGET}`,
      }),
      { album: "files" },
    ),
    "files.replaced": defineEvent(
      ZFileEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} uploaded a new version of ${LINE_TARGET}`,
      }),
      { isPosted: false },
    ),
    "files.compressed": defineEvent(
      ZFileCompressedSchema,
      ({ from, to }) => ({
        sentence: `Made smaller to upload, from ${formatMegabytes(from)} to ${formatMegabytes(to)}`,
      }),
      { isPosted: false },
    ),
    "files.categorized": defineEvent(
      ZFileCategorizedSchema,
      ({ categories, isUnsure }) => {
        if (categories.length > 0) {
          return {
            sentence: "The AI chose its categories",
            detail: categories.join(", "),
          };
        }

        return {
          sentence: isUnsure
            ? "The AI wasn’t sure of its category"
            : "The AI found no category that fits",
        };
      },
      { isPosted: false },
    ),
    "files.categorizingFailed": defineEvent(
      ZFileEventSchema,
      () => ({
        sentence: "The AI couldn’t check its categories",
      }),
      { isPosted: false },
    ),
    "files.ended": defineEvent(
      ZFileEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} marked ${LINE_TARGET} as ended`,
      }),
      { isPosted: false },
    ),
    "files.trashed": defineEvent(
      ZFileEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} moved ${LINE_TARGET} to the trash`,
      }),
      { isPosted: false },
    ),
    "files.restored": defineEvent(
      ZFileEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} restored ${LINE_TARGET} from the trash`,
      }),
      { isPosted: false },
    ),
  },
});

const formatMegabytes = (bytes: number) =>
  `${Math.max(0.1, bytes / 1_000_000).toLocaleString("en-US", { maximumFractionDigits: 1 })} MB`;
