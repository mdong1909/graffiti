import { sendFile } from "@graffiti/shared/upload/sendFile.ts";
import type { SendFileOptions } from "@graffiti/shared/upload/sendFile.ts";
import type { EditorImages } from "@graffiti/ui/markdown/MarkdownEditor";
import { z } from "zod";

import { MARKDOWN_IMAGE_DOMAINS } from "../../shared/origins.ts";
import { isUploadSrc, UPLOAD_TYPES, uploadProblem, UPLOADS_PATH } from "../../shared/uploads.ts";

/**
 * Whether an image in Markdown people write may show: one Graffiti stored, or one on a host in
 * `MARKDOWN_IMAGE_DOMAINS`. The content policy's `img-src` is built from the same list
 * (`PAGE_IMAGE_DOMAINS`), so nothing allowed here is blocked on the page.
 */
export function writtenImageAllowed(src: string): boolean {
  return isUploadSrc(src) || MARKDOWN_IMAGE_DOMAINS.allows(src);
}

/** Where Graffiti stored the image: one of its own upload addresses, never another host. */
const StoredImage = z.object({ src: z.string().refine(isUploadSrc) });

/**
 * Uploads an image to Graffiti (`routes/api/uploads/index.ts`) and resolves with its address,
 * after checking its type and size here first so a file that can't be stored isn't sent. Reports
 * bytes sent through `context.progress`, and fails with a message people can read.
 */
export async function uploadImage(
  file: File,
  context: Pick<SendFileOptions<typeof StoredImage>, "signal" | "progress" | "transport"> = {},
): Promise<string> {
  const problem = uploadProblem(file);
  if (problem) {
    throw new Error(problem);
  }
  const { src } = await sendFile(UPLOADS_PATH, {
    file,
    body: "file",
    answer: StoredImage,
    failure: "That image couldn’t be added. Try again in a moment.",
    ...context,
  });
  return src;
}

/** The editor's images: stored on Graffiti, and shown only from Graffiti or the allowed hosts. */
export const GRAFFITI_IMAGES: EditorImages = {
  upload: (file, context) => uploadImage(file, context),
  allows: writtenImageAllowed,
  accept: Object.keys(UPLOAD_TYPES).join(","),
};
