import type { FileUploadContext } from "@graffiti/shared/upload/fileUploads.ts";

const STEPS = 20;
const STEP_MS = 100;

/** An upload that only counts up, over two seconds. */
export const sendNowhere = async (file: File, { signal, progress }: FileUploadContext) => {
  for (let step = 1; step <= STEPS && !signal.aborted; step += 1) {
    await new Promise((resolve) => {
      setTimeout(resolve, STEP_MS);
    });
    progress((file.size * step) / STEPS, file.size);
  }

  signal.throwIfAborted();
};
