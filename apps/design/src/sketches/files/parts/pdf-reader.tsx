import { SidePanelReader } from "@graffiti/ui/SidePanel";
import { ActionIcon, Group, SegmentedControl, Text, Tooltip } from "@mantine/core";
import {
  DownloadSimpleIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { getPdfPath } from "./filed-contracts";
import type { FiledContract } from "./filed-contracts";
import { PdfPage, usePageCount } from "./pdf-page";

import classes from "./pdf-reader.module.css";

type PdfReaderProps = {
  contract: Pick<FiledContract, "id" | "name" | "files">;
  /** Who still has to sign, each with a field on the first page. */
  waitingFor?: ReadonlyArray<string>;
};

/** A contract's PDFs, to read: every page down the middle, under a bar to zoom, download and change file. */
export const PdfReader = ({ contract, waitingFor = [] }: PdfReaderProps) => {
  const [fileIndex, setFileIndex] = useState(0);
  const path = getPdfPath(contract, fileIndex);
  const pageCount = usePageCount(path);

  return (
    <Reader
      src={path}
      downloadName={`${contract.name.replace(/\.pdf$/, "")}.pdf`}
      start={
        contract.files.length > 1 ? (
          <SegmentedControl
            size="xs"
            aria-label="Which PDF"
            data={contract.files.map((name, index) => ({ value: String(index), label: name }))}
            value={String(fileIndex)}
            onChange={(index) => setFileIndex(Number(index))}
          />
        ) : (
          <Text size="xs" c="dimmed">
            {pageCount !== null && `${pageCount} pages`}
          </Text>
        )
      }
    >
      {Array.from({ length: pageCount ?? 1 }, (_, index) => (
        <div key={`${path}-${index}`} className={classes.page}>
          <PdfPage path={path} pageNumber={index + 1} />
          {index === 0 && waitingFor.length > 0 && (
            <Group className={classes.fields} gap="sm" wrap="nowrap">
              {waitingFor.map((name) => (
                <Text key={name} className={classes.field} size="xs">
                  Signature, {name}
                </Text>
              ))}
            </Group>
          )}
        </div>
      ))}
    </Reader>
  );
};

/** A photo, under the same bar. */
export const PhotoReader = ({ src, name }: { src: string; name: string }) => (
  <Reader src={src} downloadName={name}>
    <img className={classes.photo} src={src} alt={name} />
  </Reader>
);

type ReaderProps = {
  src: string;
  downloadName: string;
  /** At the start of the bar. */
  start?: ReactNode;
  children: ReactNode;
};

const Reader = ({ src, downloadName, start, children }: ReaderProps) => {
  const [zoom, setZoom] = useState(1);

  return (
    // A new file starts at its top.
    <SidePanelReader
      key={src}
      bar={
        <Group gap="xs" justify="space-between">
          {start}
          <Group gap={2} wrap="nowrap" ml="auto">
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
                href={src}
                download={downloadName}
                variant="subtle"
                color="gray"
                aria-label="Download"
              >
                <DownloadSimpleIcon size={16} />
              </ActionIcon>
            </Tooltip>
          </Group>
        </Group>
      }
    >
      <div className={classes.pages} style={{ width: `calc(min(100%, 780px) * ${zoom})` }}>
        {children}
      </div>
    </SidePanelReader>
  );
};

const ZOOM = { min: 0.5, max: 2, step: 0.25 };
