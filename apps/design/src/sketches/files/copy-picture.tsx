import { CornerNotice } from "@graffiti/ui/CornerNotice";
import { OverlayHeader } from "@graffiti/ui/OverlayHeader";
import { Button, CloseButton, Group, Paper, Stack, Text } from "@mantine/core";
import { CheckCircleIcon, UploadSimpleIcon } from "@phosphor-icons/react";

import type { SketchInfo } from "../sketch";
import { CopyFace } from "./parts/copy-face";
import { CopyWindow } from "./parts/copy-window";
import type { Copy, CopyUploads } from "./parts/copy-window";

export const sketch: SketchInfo = {
  title: "With its picture",
  summary:
    "Still in the corner, but it shows the file you already have: its first page, name and the day it was added, with the buttons on a line of their own.",
  tradeOff: "Easy to recognise, but a taller notice that covers more of a phone.",
  alternativesFor: "Uploading a file again",
  status: "proposed",
  order: 31,
};

export const Sketch = () => (
  <CopyWindow
    renderAnswer={(uploads, copies) =>
      uploads.list.length > 0 && (
        <CornerNotice isOverDialogs>
          <PictureNotice uploads={uploads} copies={copies} />
        </CornerNotice>
      )
    }
  />
);

const PictureNotice = ({
  uploads,
  copies,
}: {
  uploads: CopyUploads;
  copies: ReadonlyArray<Copy>;
}) => {
  const { sentFiles } = uploads.summary;
  const sent = `${sentFiles} ${sentFiles === 1 ? "file" : "files"} uploaded`;

  return (
    <Paper withBorder radius="lg" shadow="xl">
      <OverlayHeader
        icon={UploadSimpleIcon}
        title={copies.length > 0 ? "Already in Files" : sent}
        close={<CloseButton size="sm" aria-label="Dismiss" onClick={uploads.clear} />}
      />
      <Stack gap="md" p="md" pt="xs">
        {copies.map(({ upload, file }) => (
          <CopyFace key={upload.id} file={file}>
            <Group gap="xs" mt={6}>
              <Button size="compact-xs" variant="default">
                Open
              </Button>
              <Button
                size="compact-xs"
                variant="subtle"
                color="gray"
                onClick={() => uploads.retry(upload.id)}
              >
                Upload anyway
              </Button>
            </Group>
          </CopyFace>
        ))}
        {copies.length > 0 && sentFiles > 0 && (
          <Group gap="xs">
            <CheckCircleIcon size={16} weight="fill" color="var(--mantine-color-positive-6)" />
            <Text size="xs" c="dimmed">
              {sent}
            </Text>
          </Group>
        )}
      </Stack>
    </Paper>
  );
};
