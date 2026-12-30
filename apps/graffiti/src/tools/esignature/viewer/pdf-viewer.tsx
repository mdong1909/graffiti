import { PDF_VIEWER_PAGE_CLASSNAME } from "@graffiti/shared/constants/pdf-viewer.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { TurnableSheet, turnClockwise } from "@graffiti/ui/files/TurnableSheet";
import type { QuarterTurn } from "@graffiti/ui/files/TurnableSheet";
import { FileTextIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import pMap from "p-map";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type React from "react";

import type { ImageLoadingState, PageRenderData } from "./envelope-render-provider";
import { takePdf } from "./pdf-bytes";
import { PdfViewerPageImage } from "./pdf-viewer-page-image";
import { PdfViewerErrorState, PdfViewerLoadingState } from "./pdf-viewer-states";
import { openPdf } from "./pdfjs";
import { useScrollToPage } from "./use-scroll-to-page";
import { useVirtualList } from "./use-virtual-list";
import type { ScrollTarget } from "./use-virtual-list";

import classes from "./pdf-viewer.module.css";

type PageMeta = {
  width: number;
  height: number;
};

type LoadingState = "loading" | "loaded" | "error";

const LOW_RENDER_RESOLUTION = 1;
const HIGH_RENDER_RESOLUTION = 2;
const IDLE_RENDER_DELAY = 200;

// 32px for the page number text and margins (my-2 = 8px * 2 + ~16px text) plus 2px
// so the page outline ring (drawn outside the page box) does not touch neighbouring items.
const PAGE_ITEM_EXTRA_HEIGHT = 34;

export type PDFViewerProps = {
  className?: string;

  /**
   * The PDF data to render.
   *
   * If it's a URL, it will be fetched and rendered.
   *
   * If null will render an empty state.
   */
  data: Uint8Array | string | null;

  /**
   * Ref to the scrollable parent container that handles scrolling.
   *
   * This must point to an element with `overflow-y: auto` or `overflow-y: scroll`
   * that is an ancestor of this component, or `'window'` to use the browser
   * window as the scroll container.
   */
  scrollParentRef: ScrollTarget;

  onDocumentLoad?: () => void;

  /**
   * Values above 1 can overflow the container horizontally, so the scroll
   * parent should allow horizontal scrolling.
   */
  zoom?: number;

  maxPageWidth?: number;

  /** Leaves room below the last page for a toolbar that floats over the pages. */
  hasFloatingToolbar?: boolean;

  /** The address of a picture of the first page, shown until that page is drawn. */
  firstPagePicture?: string;

  /** Puts a button on each page to turn it, only for as long as the document is open. */
  canTurnPages?: boolean;

  /**
   * Additional component to render next to the image, such as a Konva canvas
   * for rendering fields.
   */
  customPageRenderer?: React.FunctionComponent<{ pageData: PageRenderData }>;
} & React.HTMLAttributes<HTMLDivElement>;

export default function PDFViewer({
  className,
  data,
  scrollParentRef,
  onDocumentLoad,
  zoom = 1,
  maxPageWidth,
  hasFloatingToolbar = false,
  firstPagePicture,
  canTurnPages = false,
  customPageRenderer,
  ...props
}: PDFViewerProps) {
  const $el = useRef<HTMLDivElement>(null);

  const [loadingState, setLoadingState] = useState<LoadingState>("loading");

  // The ref is what the effect destroys; the state is what renders.
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);

  const [pages, setPages] = useState<Array<PageMeta>>([]);

  useEffect(() => {
    if (!data) {
      return;
    }

    let isCancelled = false;

    const fetchMetadata = async () => {
      try {
        setLoadingState("loading");
        setPages([]);

        if (isCancelled) {
          return;
        }

        const bytes = typeof data === "string" ? await takePdf(data) : new Uint8Array(data);

        if (isCancelled) {
          return;
        }

        const loadedPdf = await openPdf(bytes);

        if (isCancelled) {
          await loadedPdf.destroy();
          return;
        }

        // Destroy previous PDF if it exists
        if (pdfRef.current) {
          await pdfRef.current.destroy();
        }

        pdfRef.current = loadedPdf;
        setPdf(loadedPdf);

        // Fetch the pages
        const pages = await pMap(
          Array.from({ length: loadedPdf.numPages }),
          async (_, pageIndex) => {
            const page = await loadedPdf.getPage(pageIndex + 1);
            const viewport = page.getViewport({ scale: 1 });

            return {
              width: viewport.width,
              height: viewport.height,
            };
          },
        );

        if (isCancelled) {
          return;
        }

        setPages(pages);

        setLoadingState("loaded");
      } catch (error) {
        if (isCancelled) {
          return;
        }

        logger.error(error);
        setLoadingState("error");
      }
    };

    void fetchMetadata();

    return () => {
      isCancelled = true;

      if (pdfRef.current) {
        void pdfRef.current.destroy();
        pdfRef.current = null;
      }
    };
  }, [data]);

  // Notify when document is loaded
  useEffect(() => {
    if (loadingState === "loaded" && onDocumentLoad) {
      onDocumentLoad();
    }
  }, [loadingState, onDocumentLoad]);

  const isLoading = loadingState === "loading";
  const hasError = loadingState === "error";

  if (!data) {
    return (
      <div ref={$el} className={clsx(classes.root, className)} {...props}>
        <EmptyNote icon={FileTextIcon} bordered>
          No document found
        </EmptyNote>
      </div>
    );
  }

  return (
    <div ref={$el} className={clsx(classes.root, className)} {...props}>
      {/* Loading State */}
      {isLoading && (
        <PdfViewerLoadingState
          firstPagePicture={firstPagePicture}
          zoom={zoom}
          maxPageWidth={maxPageWidth}
        />
      )}

      {/* Error State */}
      {hasError && <PdfViewerErrorState />}

      {/* Loaded State */}
      {loadingState === "loaded" && pages.length > 0 && pdf && (
        <VirtualizedPageList
          scrollParentRef={scrollParentRef}
          constraintRef={$el}
          numPages={pages.length}
          pages={pages}
          pdf={pdf}
          zoom={zoom}
          maxPageWidth={maxPageWidth}
          hasFloatingToolbar={hasFloatingToolbar}
          firstPagePicture={firstPagePicture}
          canTurnPages={canTurnPages}
          customPageRenderer={customPageRenderer}
        />
      )}
    </div>
  );
}

type VirtualizedPageListProps = {
  scrollParentRef: ScrollTarget;
  constraintRef: React.RefObject<HTMLDivElement | null>;
  pages: Array<PageMeta>;
  numPages: number;
  pdf: PDFDocumentProxy;
  zoom: number;
  maxPageWidth?: number;
  hasFloatingToolbar: boolean;
  firstPagePicture?: string;
  canTurnPages: boolean;
  customPageRenderer?: React.FunctionComponent<{ pageData: PageRenderData }>;
};

const VirtualizedPageList = ({
  scrollParentRef,
  constraintRef,
  pages: uprightPages,
  numPages,
  pdf,
  zoom,
  maxPageWidth,
  hasFloatingToolbar,
  firstPagePicture,
  canTurnPages,
  customPageRenderer,
}: VirtualizedPageListProps) => {
  const contentRef = useRef<HTMLDivElement>(null);
  // Kept here and not in the page, which is gone once it's scrolled far enough away.
  const [turns, setTurns] = useState<Readonly<Record<number, QuarterTurn>>>({});

  const pages = useMemo(
    () => uprightPages.map((page, index) => getTurnedPage(page, turns[index] ?? 0)),
    [uprightPages, turns],
  );

  const { virtualItems, totalSize, constraintWidth, scrollToItem } = useVirtualList({
    scrollRef: scrollParentRef,
    constraintRef,
    contentRef,
    itemCount: numPages,
    itemSize: (index, width) =>
      getPageItemSize(pages[index], getDisplayWidth(width, zoom, maxPageWidth)),
    overscan: 5,
  });

  const displayWidth = getDisplayWidth(constraintWidth, zoom, maxPageWidth);

  useScrollToPage(contentRef, scrollToItem);

  const previousDisplayWidthRef = useRef(displayWidth);

  // Keeps the viewport's center point stable across zoom, otherwise zooming
  // anchors to the top left of the content.
  useLayoutEffect(() => {
    const previousDisplayWidth = previousDisplayWidthRef.current;
    previousDisplayWidthRef.current = displayWidth;

    if (previousDisplayWidth === displayWidth || previousDisplayWidth === 0 || displayWidth === 0) {
      return;
    }

    const contentEl = contentRef.current;
    const scrollEl =
      scrollParentRef === "window" ? document.scrollingElement : scrollParentRef.current;

    if (!contentEl || !scrollEl) {
      return;
    }

    const viewportHeight =
      scrollParentRef === "window" ? window.innerHeight : scrollEl.clientHeight;

    // Only depends on the content above the page list, which is unaffected by zoom.
    const contentOffsetTop =
      contentEl.getBoundingClientRect().top -
      (scrollParentRef === "window" ? 0 : scrollEl.getBoundingClientRect().top) +
      scrollEl.scrollTop;

    const oldMetrics = computePageMetrics(pages, previousDisplayWidth);
    const newMetrics = computePageMetrics(pages, displayWidth);

    const oldCenterY = Math.min(
      Math.max(0, scrollEl.scrollTop + viewportHeight / 2 - contentOffsetTop),
      oldMetrics.totalSize,
    );

    let pageIndex = 0;

    for (let i = 0; i < pages.length; i += 1) {
      if (oldMetrics.offsets[i] <= oldCenterY) {
        pageIndex = i;
      } else {
        break;
      }
    }

    const pageFraction =
      oldMetrics.sizes[pageIndex] > 0
        ? (oldCenterY - oldMetrics.offsets[pageIndex]) / oldMetrics.sizes[pageIndex]
        : 0;

    const newCenterY = newMetrics.offsets[pageIndex] + pageFraction * newMetrics.sizes[pageIndex];

    scrollEl.scrollTo({
      top: Math.max(0, newCenterY + contentOffsetTop - viewportHeight / 2),
      left: Math.max(0, (scrollEl.scrollWidth - scrollEl.clientWidth) / 2),
    });
  }, [displayWidth, pages, scrollParentRef]);

  return (
    <div
      ref={contentRef}
      // Note: This is actually used.
      data-pdf-content=""
      data-page-count={numPages}
      style={{
        height: `${totalSize}px`,
        width: displayWidth > 0 ? `${displayWidth}px` : "100%",
        // Not flex centering: overflowing pages must stay reachable by scrolling.
        margin: "0 auto",
        position: "relative",
      }}
    >
      {virtualItems.map((virtualItem) => {
        const index = virtualItem.index;
        const pageMeta = uprightPages[index];
        const turn = turns[index] ?? 0;
        const pageNumber = index + 1;

        // Calculate scale based on the rendered page width, which is the page's height when it's on its side.
        const scale = displayWidth / pages[index].width;

        const scaledWidth = Math.round(pageMeta.width * scale);
        const scaledHeight = Math.round(pageMeta.height * scale);

        const page = (
          <PdfViewerPage
            unscaledWidth={pageMeta.width}
            unscaledHeight={pageMeta.height}
            scaledWidth={scaledWidth}
            scaledHeight={scaledHeight}
            pageNumber={pageNumber}
            pdf={pdf}
            scale={scale}
            picture={index === 0 ? firstPagePicture : undefined}
            customPageRenderer={customPageRenderer}
          />
        );

        return (
          <div
            key={virtualItem.key}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: displayWidth,
              height: `${virtualItem.size}px`,
              transform: `translateY(${virtualItem.start}px)`,
            }}
          >
            {canTurnPages ? (
              <TurnableSheet
                name={`page ${pageNumber}`}
                turn={turn}
                onTurn={() => setTurns({ ...turns, [index]: turnClockwise(turn) })}
                ratio={pageMeta.width / pageMeta.height}
                width={displayWidth}
              >
                {page}
              </TurnableSheet>
            ) : (
              page
            )}

            <p
              className={clsx(
                classes.pageLabel,
                hasFloatingToolbar && index === numPages - 1 && classes.toolbarRoom,
              )}
            >
              Page {pageNumber} of {numPages}
            </p>
          </div>
        );
      })}
    </div>
  );
};

const getTurnedPage = (page: PageMeta, turn: QuarterTurn): PageMeta =>
  turn === 90 || turn === 270 ? { width: page.height, height: page.width } : page;

const getDisplayWidth = (constraintWidth: number, zoom: number, maxPageWidth?: number) => {
  if (constraintWidth === 0) {
    return 0;
  }

  const baseWidth =
    maxPageWidth !== undefined ? Math.min(constraintWidth, maxPageWidth) : constraintWidth;

  return Math.floor(baseWidth * zoom);
};

// Shared by the virtual list `itemSize` and `computePageMetrics` so the two cannot drift apart.
const getPageItemSize = (pageMeta: PageMeta, displayWidth: number) => {
  const aspectRatio = pageMeta.height / pageMeta.width;

  return displayWidth * aspectRatio + PAGE_ITEM_EXTRA_HEIGHT;
};

const computePageMetrics = (pages: Array<PageMeta>, displayWidth: number) => {
  const offsets: Array<number> = [];
  const sizes: Array<number> = [];

  let totalSize = 0;

  for (const pageMeta of pages) {
    const size = getPageItemSize(pageMeta, displayWidth);

    offsets.push(totalSize);
    sizes.push(size);
    totalSize += size;
  }

  return { offsets, sizes, totalSize };
};

type PdfViewerPageProps = {
  pageNumber: number;
  pdf: PDFDocumentProxy;
  unscaledWidth: number;
  unscaledHeight: number;
  scaledWidth: number;
  scaledHeight: number;
  scale: number;
  /** Shown until the page is drawn. */
  picture?: string;
  customPageRenderer?: React.FunctionComponent<{ pageData: PageRenderData }>;
};

const PdfViewerPage = ({
  pageNumber,
  pdf,
  unscaledWidth,
  unscaledHeight,
  scaledWidth,
  scaledHeight,
  scale,
  picture,
  customPageRenderer: CustomPageRenderer,
}: PdfViewerPageProps) => {
  const { imageProps, imageLoadingState } = usePdfPageImage({
    pageNumber,
    pdf,
    unscaledWidth,
    unscaledHeight,
    scaledWidth,
    scaledHeight,
    scale,
  });

  return (
    <div className={classes.page} style={{ width: scaledWidth, height: scaledHeight }}>
      {CustomPageRenderer && imageLoadingState === "loaded" && (
        <CustomPageRenderer
          pageData={{
            scale,
            pageIndex: pageNumber - 1,
            pageNumber,
            pageWidth: unscaledWidth,
            pageHeight: unscaledHeight,
            imageLoadingState,
          }}
        />
      )}

      <PdfViewerPageImage
        imageLoadingState={imageLoadingState}
        imageProps={imageProps}
        picture={picture}
      />
    </div>
  );
};

/**
 * Manages rendering a page from a pdf.
 */
const usePdfPageImage = ({
  pageNumber,
  pdf,
  scale,
  scaledWidth,
  scaledHeight,
}: PdfViewerPageProps) => {
  const [imageLoadingState, setImageLoadingState] = useState<ImageLoadingState>("loading");

  const [imageUrl, setImageUrl] = useState("");
  const renderTaskRef = useRef<RenderTask | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const renderedResolutionRef = useRef<number | null>(null);
  const renderedPageNumberRef = useRef<number | null>(null);
  const renderedPdfRef = useRef<PDFDocumentProxy | null>(null);

  useEffect(() => {
    let isCancelled = false;

    const cancelRenderTask = () => {
      if (!renderTaskRef.current) {
        return;
      }

      renderTaskRef.current.cancel();
      renderTaskRef.current = null;
    };

    const hasMatchingRenderedImage = (resolution: number) => {
      return (
        renderedPdfRef.current === pdf &&
        renderedPageNumberRef.current === pageNumber &&
        renderedResolutionRef.current === resolution
      );
    };

    const setRenderedImageMeta = (resolution: number) => {
      renderedPdfRef.current = pdf;
      renderedPageNumberRef.current = pageNumber;
      renderedResolutionRef.current = resolution;
    };

    const renderAtResolution = async (resolution: number) => {
      let currentTask: RenderTask | null = null;

      try {
        if (isCancelled) {
          return;
        }

        if (hasMatchingRenderedImage(resolution)) {
          return;
        }

        cancelRenderTask();

        const page = await pdf.getPage(pageNumber);

        if (isCancelled) {
          return;
        }

        const renderScale = scale * resolution;
        const viewport = page.getViewport({ scale: renderScale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        const context = canvas.getContext("2d");

        if (!context) {
          throw new Error("Failed to get canvas context");
        }

        currentTask = page.render({
          canvasContext: context,
          viewport,
          canvas,
        });
        renderTaskRef.current = currentTask;

        await currentTask.promise;

        if (isCancelled || renderTaskRef.current !== currentTask) {
          return;
        }

        setRenderedImageMeta(resolution);

        setImageUrl(canvas.toDataURL("image/jpeg"));
      } catch (error) {
        if (error instanceof Error && error.name === "RenderingCancelledException") {
          return;
        }

        if (!isCancelled) {
          logger.error(error);

          setImageLoadingState("error");
        }
      } finally {
        if (renderTaskRef.current === currentTask) {
          renderTaskRef.current = null;
        }
      }
    };

    const render = async () => {
      await renderAtResolution(LOW_RENDER_RESOLUTION);

      if (isCancelled) {
        return;
      }

      // Only once the quick one is there: the sharp one cancels it, and a slow page would show nothing until then.
      idleTimerRef.current = setTimeout(() => {
        void renderAtResolution(HIGH_RENDER_RESOLUTION);
      }, IDLE_RENDER_DELAY);
    };

    void render();

    return () => {
      isCancelled = true;

      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }

      cancelRenderTask();
    };
  }, [pdf, pageNumber, scale]);

  const imageProps = useMemo(
    (): React.ImgHTMLAttributes<HTMLImageElement> & { alt: ""; "data-page-number": number } => ({
      className: PDF_VIEWER_PAGE_CLASSNAME,
      width: scaledWidth,
      height: scaledHeight,
      // Pin the rendered size to the page size. The reset (`theme.css`) applies
      // `max-width: 100%; height: auto` to images, which would otherwise let
      // the container clamp the image out of alignment with the page overlay.
      style: {
        width: scaledWidth,
        height: scaledHeight,
        maxWidth: "none",
      },
      alt: "",
      onLoad: () => setImageLoadingState("loaded"),
      onError: () => setImageLoadingState("error"),
      src: imageUrl,
      "data-page-number": pageNumber,
      draggable: false,
    }),
    [scaledWidth, scaledHeight, imageUrl, pageNumber],
  );

  return {
    imageProps,
    imageLoadingState,
  };
};
