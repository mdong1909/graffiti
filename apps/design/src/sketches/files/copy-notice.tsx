import { CornerNotice } from "@graffiti/ui/CornerNotice";
import { UploadNotice } from "@graffiti/ui/UploadNotice";
import { Anchor } from "@mantine/core";

import type { SketchInfo } from "../sketch";
import { CopyWindow } from "./parts/copy-window";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "The upload notice in the corner says a file is already in Files, with a link to it, and offers to upload it anyway.",
  tradeOff: "Small and out of the way, but the button leaves little room for long names.",
  alternativesFor: "Uploading a file again",
  status: "mirror",
  order: 30,
};

export const Sketch = () => (
  <CopyWindow
    renderAnswer={(uploads) =>
      uploads.list.length > 0 && (
        <CornerNotice isOverDialogs>
          <UploadNotice
            uploads={uploads}
            describeCopy={({ name }) => (
              <>
                Already in Files as{" "}
                <Anchor href="/tools/files/list" inherit underline="always">
                  {name}
                </Anchor>
              </>
            )}
          />
        </CornerNotice>
      )
    }
  />
);
