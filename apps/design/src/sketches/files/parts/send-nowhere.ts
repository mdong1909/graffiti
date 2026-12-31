import { DROP_ACCEPT, UNSUPPORTED_UPLOAD } from "@graffiti/shared/files/file-types.ts";
import { acceptsType } from "@graffiti/shared/upload/accept.ts";
import type { FileUploadContext } from "@graffiti/shared/upload/fileUploads.ts";

const STEPS = 20;
const STEP_MS = 100;

/** An upload that only counts up, over two seconds, or refuses a file as the app does. */
export const sendNowhere = async (file: File, { signal, progress }: FileUploadContext) => {
  if (!acceptsType(DROP_ACCEPT, file.type)) {
    return UNSUPPORTED_UPLOAD;
  }

  for (let step = 1; step <= STEPS && !signal.aborted; step += 1) {
    await new Promise((resolve) => {
      setTimeout(resolve, STEP_MS);
    });
    progress((file.size * step) / STEPS, file.size);
  }

  signal.throwIfAborted();
};
