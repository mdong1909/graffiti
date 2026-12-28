import { Dialog } from "@graffiti/ui/Dialog";
import { Button, Stack } from "@mantine/core";
import { CopyIcon } from "@phosphor-icons/react";

import type { SketchInfo } from "../sketch";
import { CopyFace } from "./parts/copy-face";
import { CopyWindow } from "./parts/copy-window";

export const sketch: SketchInfo = {
  title: "Ask in a dialog",
  summary:
    "A dialog stops you and lists every copy together, so one answer settles them all: skip them, or upload them anyway.",
  tradeOff:
    "Impossible to miss, but it interrupts whatever you were doing, and copies can't be answered one by one.",
  alternativesFor: "Uploading a file again",
  status: "proposed",
  order: 32,
};

export const Sketch = () => (
  <CopyWindow
    renderAnswer={(uploads, copies) => {
      const isOne = copies.length === 1;

      return (
        <Dialog
          opened={copies.length > 0}
          onClose={uploads.clear}
          size="xs"
          icon={CopyIcon}
          title={
            isOne ? "This file is already in Files" : `${copies.length} files are already in Files`
          }
          footer={
            <>
              <Button
                variant="default"
                onClick={() => {
                  for (const { upload } of copies) {
                    uploads.retry(upload.id);
                  }
                }}
              >
                Upload anyway
              </Button>
              <Button onClick={uploads.clear}>{isOne ? "Skip it" : "Skip them"}</Button>
            </>
          }
        >
          <Stack gap="md" p="md">
            {copies.map(({ upload, file }) => (
              <CopyFace key={upload.id} file={file} />
            ))}
          </Stack>
        </Dialog>
      );
    }}
  />
);
