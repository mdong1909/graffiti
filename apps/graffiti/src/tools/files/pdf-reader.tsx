import { ActionIcon, Group, Text, Tooltip } from "@mantine/core";
import {
  DownloadSimpleIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
} from "@phosphor-icons/react";
import { useRef, useState } from "react";
import type { ComponentProps } from "react";

import PdfViewer from "../esignature/viewer/pdf-viewer-lazy";
import { PdfViewerLoadingState } from "../esignature/viewer/pdf-viewer-states";
import { formatDownloadPath, formatPdfPath } from "./paths";

import classes from "./pdf-reader.module.css";

type PdfReaderProps = {
  /** The id of the version to show. */
  pdfId: string;
  /** The address of a picture of its first page, to show until the PDF is there. */
  picture?: string;
  /** What to draw instead of that version, or null while that isn't known yet. Download still gives the version. */
  data?: Uint8Array | string | null;
  /** Drawn over each page. */
  pageRenderer?: ComponentProps<typeof PdfViewer>["customPageRenderer"];
};

/** A PDF to read: every page down the middle, under a bar to zoom and download. */
export const PdfReader = ({ pdfId, picture, data, pageRenderer }: PdfReaderProps) => {
  const scroller = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

  return (
    <div className={classes.reader}>
      <Group className={classes.bar} gap="xs" justify="flex-end" wrap="nowrap">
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
              href={formatDownloadPath(pdfId)}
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

      <div ref={scroller} className={classes.scroller}>
        {data === null ? (
          <PdfViewerLoadingState
            firstPagePicture={picture}
            zoom={zoom}
            maxPageWidth={MAX_PAGE_WIDTH}
          />
        ) : (
          <PdfViewer
            data={data ?? formatPdfPath(pdfId)}
            scrollParentRef={scroller}
            zoom={zoom}
            maxPageWidth={MAX_PAGE_WIDTH}
            firstPagePicture={picture}
            customPageRenderer={pageRenderer}
          />
        )}
      </div>
    </div>
  );
};

const MAX_PAGE_WIDTH = 780;

const ZOOM = { min: 0.5, max: 2, step: 0.25 };
