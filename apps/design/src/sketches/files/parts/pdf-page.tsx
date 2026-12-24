import { Skeleton, Text } from "@mantine/core";
import { useEffect, useRef, useState } from "react";

import { loadPdf } from "./load-pdf";

import classes from "./pdf-page.module.css";

type PdfPageProps = {
  path: string;
  /** From 1. */
  pageNumber: number;
  /** How finely it's drawn. The default stays sharp when zoomed in on a high-density screen. */
  pixelsPerPoint?: number;
};

/** One page of a PDF, as wide as what it's in. */
export const PdfPage = ({ path, pageNumber, pixelsPerPoint = 2.5 }: PdfPageProps) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "drawn" | "failed">("loading");

  useEffect(() => {
    let isCancelled = false;

    const draw = async () => {
      const pdf = await loadPdf(path);
      const page = await pdf.getPage(pageNumber);

      if (isCancelled || !canvas.current) {
        return;
      }

      const viewport = page.getViewport({ scale: pixelsPerPoint });

      canvas.current.width = viewport.width;
      canvas.current.height = viewport.height;
      await page.render({ canvas: canvas.current, viewport }).promise;

      if (!isCancelled) {
        setState("drawn");
      }
    };

    draw().catch(() => {
      if (!isCancelled) {
        setState("failed");
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [path, pageNumber, pixelsPerPoint]);

  return (
    <div className={classes.page}>
      <canvas ref={canvas} className={classes.canvas} />
      {state === "loading" && <Skeleton className={classes.over} radius={0} />}
      {state === "failed" && (
        <Text size="sm" c="red" className={classes.over} p="md">
          This page couldn’t be shown.
        </Text>
      )}
    </div>
  );
};

/** How many pages a PDF has, or null until it's known. */
export const usePageCount = (path: string) => {
  const [counted, setCounted] = useState<{ path: string; count: number } | null>(null);

  useEffect(() => {
    let isCancelled = false;

    loadPdf(path).then(
      ({ numPages }) => {
        if (!isCancelled) {
          setCounted({ path, count: numPages });
        }
      },
      // The page itself says that it failed.
      () => {},
    );

    return () => {
      isCancelled = true;
    };
  }, [path]);

  return counted?.path === path ? counted.count : null;
};
