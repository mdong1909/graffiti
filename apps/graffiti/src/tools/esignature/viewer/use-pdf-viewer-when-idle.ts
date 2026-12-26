import { whenIdle } from "@graffiti/client/long-list/idle.ts";
import { useEffect } from "react";

import { preparePdfViewer } from "./pdf-viewer-lazy";

/** Loads the viewer once a page with files to open has nothing else to do. */
export const usePdfViewerWhenIdle = (hasFiles: boolean) => {
  useEffect(
    () =>
      hasFiles
        ? whenIdle(() => {
            // Opening a file loads it again, and says when that fails.
            preparePdfViewer().catch(() => {});
          })
        : undefined,
    [hasFiles],
  );
};
