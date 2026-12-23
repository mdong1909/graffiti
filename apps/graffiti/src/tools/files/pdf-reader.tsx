import { ActionIcon, Group, SegmentedControl, Text, Tooltip } from "@mantine/core";
import {
  DownloadSimpleIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
} from "@phosphor-icons/react";
import { useRef, useState } from "react";

import PdfViewer from "../esignature/viewer/pdf-viewer-lazy";
import type { FiledFile } from "./views";

import classes from "./pdf-reader.module.css";

type PdfReaderProps = {
  /** In order, and at least one. */
  files: ReadonlyArray<FiledFile>;
};

/** A contract's PDFs, to read: every page down the middle, under a bar to zoom, download and change file. */
export const PdfReader = ({ files }: PdfReaderProps) => {
  const scroller = useRef<HTMLDivElement>(null);
  const [fileId, setFileId] = useState(files[0].id);
  const [zoom, setZoom] = useState(1);
  const url = `/api/filed-files/${fileId}`;

  return (
    <div className={classes.reader}>
      <Group className={classes.bar} gap="xs" justify="space-between" wrap="nowrap">
        <div className={classes.files}>
          {files.length > 1 ? (
            <SegmentedControl
              size="xs"
              aria-label="Which PDF"
              data={files.map(({ id, title }) => ({ value: id, label: title }))}
              value={fileId}
              onChange={setFileId}
            />
          ) : (
            <Text size="xs" c="dimmed" truncate>
              {files[0].title}
            </Text>
          )}
        </div>
        <Group gap={2} wrap="nowrap">
          <Tooltip label="Zoom out">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Zoom out"
              disabled={zoom <= ZOOM.min}
              onClick={() => setZoom(zoom - ZOOM.step)}
            >
              <MagnifyingGlassMinusIcon size={16} />
            </ActionIcon>
          </Tooltip>
          <Text size="xs" c="dimmed" w={36} ta="center">
            {Math.round(zoom * 100)}%
          </Text>
          <Tooltip label="Zoom in">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Zoom in"
              disabled={zoom >= ZOOM.max}
              onClick={() => setZoom(zoom + ZOOM.step)}
            >
              <MagnifyingGlassPlusIcon size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Download">
            <ActionIcon
              component="a"
              href={`${url}?download=1`}
              download
              variant="subtle"
              color="gray"
              aria-label="Download"
            >
              <DownloadSimpleIcon size={16} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Group>

      {/* A new file starts at its top. */}
      <div key={url} ref={scroller} className={classes.scroller}>
        <PdfViewer data={url} scrollParentRef={scroller} zoom={zoom} maxPageWidth={780} />
      </div>
    </div>
  );
};

const ZOOM = { min: 0.5, max: 2, step: 0.25 };
