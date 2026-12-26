import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { z } from "zod";

import { defineEvent, defineToolEvents } from "../define-events";

const ZFileEventSchema = z.object({
  title: z.string(),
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
    "files.replaced": defineEvent(ZFileEventSchema, () => ({
      sentence: `${LINE_ACTOR} uploaded a new version of ${LINE_TARGET}`,
    })),
    "files.ended": defineEvent(ZFileEventSchema, () => ({
      sentence: `${LINE_ACTOR} marked ${LINE_TARGET} as ended`,
    })),
    "files.trashed": defineEvent(
      ZFileEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} moved ${LINE_TARGET} to the trash`,
      }),
      { album: "files" },
    ),
    "files.restored": defineEvent(
      ZFileEventSchema,
      () => ({
        sentence: `${LINE_ACTOR} restored ${LINE_TARGET} from the trash`,
      }),
      { album: "files" },
    ),
  },
});
