import { TurnableSheet, turnClockwise } from "@graffiti/ui/files/TurnableSheet";
import type { QuarterTurn } from "@graffiti/ui/files/TurnableSheet";
import { SidePanelReader } from "@graffiti/ui/SidePanel";
import { ActionIcon, Group, Text, Tooltip } from "@mantine/core";
import {
  DownloadSimpleIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
} from "@phosphor-icons/react";
import { useRef, useState } from "react";
import type { ComponentProps, ReactNode, RefObject } from "react";

import PdfViewer from "../esignature/viewer/pdf-viewer-lazy";
import { PdfViewerLoadingState } from "../esignature/viewer/pdf-viewer-states";
import { formatDownloadPath, formatPdfPath } from "./paths";

import classes from "./pdf-reader.module.css";

type PdfReaderProps = {
  /** Where the PDF is. */
  url: string;
  /** Where to download it, when that's another address. */
  downloadUrl?: string | null;
  /** The address of a picture of its first page, to show until the PDF is there. */
  picture?: string;
  /** What to draw instead of it, or null while that isn't known yet. Download still gives the one at the address. */
  data?: Uint8Array | string | null;
  /** Drawn over each page. */
  pageRenderer?: ComponentProps<typeof PdfViewer>["customPageRenderer"];
};

/** A PDF to read: every page down the middle, each with a button to turn it, under a bar to zoom and download. */
export const PdfReader = ({
  url,
  downloadUrl = url,
  picture,
  data,
  pageRenderer,
}: PdfReaderProps) => (
  <Reader downloadUrl={downloadUrl}>
    {({ zoom, scroller }) =>
      data === null ? (
        <PdfViewerLoadingState
          firstPagePicture={picture}
          zoom={zoom}
          maxPageWidth={MAX_PAGE_WIDTH}
        />
      ) : (
        <PdfViewer
          data={data ?? url}
          scrollParentRef={scroller}
          zoom={zoom}
          maxPageWidth={MAX_PAGE_WIDTH}
          firstPagePicture={picture}
          canTurnPages
          customPageRenderer={pageRenderer}
        />
      )
    }
  </Reader>
);

type ReaderProps = {
  downloadUrl: string | null;
  children: (view: { zoom: number; scroller: RefObject<HTMLDivElement | null> }) => ReactNode;
};

const Reader = ({ downloadUrl, children }: ReaderProps) => {
  const scroller = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

  return (
    <SidePanelReader
      scrollerRef={scroller}
      bar={
        <Group gap="xs" justify="flex-end" wrap="nowrap">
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
            {downloadUrl && (
              <Tooltip label="Download">
                <ActionIcon
                  component="a"
                  href={downloadUrl}
                  download
                  variant="subtle"
                  color="gray"
                  aria-label="Download"
                >
                  <DownloadSimpleIcon size={16} />
                </ActionIcon>
              </Tooltip>
            )}
          </Group>
        </Group>
      }
    >
      {children({ zoom, scroller })}
    </SidePanelReader>
  );
};

type FilePdfReaderProps = Omit<PdfReaderProps, "url" | "downloadUrl"> & {
  /** The id of the version to show. */
  pdfId: string;
  hideDownload?: boolean;
};

/** One version of a file, to read. */
export const FilePdfReader = ({ pdfId, hideDownload, ...props }: FilePdfReaderProps) => (
  <PdfReader
    {...props}
    url={formatPdfPath(pdfId)}
    downloadUrl={hideDownload ? null : formatDownloadPath(pdfId)}
  />
);

/** A photo, as wide as the panel until it's zoomed. */
export const FilePhotoReader = ({ pdfId, name }: { pdfId: string; name: string }) => {
  const photo = useRef<HTMLImageElement>(null);
  const [turned, setTurned] = useState<{ turn: QuarterTurn; ratio?: number }>({ turn: 0 });

  const turnPhoto = () => {
    // Nothing to turn until it's there.
    if (!photo.current?.naturalWidth) {
      return;
    }

    setTurned({
      turn: turnClockwise(turned.turn),
      ratio: photo.current.naturalWidth / photo.current.naturalHeight,
    });
  };

  return (
    <Reader downloadUrl={formatDownloadPath(pdfId)}>
      {({ zoom }) => (
        <TurnableSheet
          name="photo"
          {...turned}
          onTurn={turnPhoto}
          width={`${zoom * 100}%`}
          maxWidth={MAX_PAGE_WIDTH * zoom}
        >
          <img ref={photo} className={classes.photo} src={formatPdfPath(pdfId)} alt={name} />
        </TurnableSheet>
      )}
    </Reader>
  );
};

const MAX_PAGE_WIDTH = 780;

const ZOOM = { min: 0.5, max: 2, step: 0.25 };
