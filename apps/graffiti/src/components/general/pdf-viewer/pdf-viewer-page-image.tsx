import type { ImageLoadingState } from "@graffiti/lib/client-only/providers/envelope-render-provider";
import { cn } from "@graffiti/ui/lib/utils";
import { SkeletonBlock } from "@graffiti/ui/primitives/skeletons";

import classes from "./pdf-viewer.module.css";

type PdfViewerPageImageProps = {
  imageLoadingState: ImageLoadingState;

  /**
   * Whether the page and everything drawn on it are ready to be shown.
   */
  isPageReady: boolean;

  imageProps: React.ImgHTMLAttributes<HTMLImageElement> & { alt: ""; "data-page-number": number };
};

export const PdfViewerPageImage = ({
  imageLoadingState,
  isPageReady,
  imageProps,
}: PdfViewerPageImageProps) => {
  const isLoading = !isPageReady && imageLoadingState !== "error";

  return (
    <>
      {/* Loading State */}
      {isLoading && (
        <div className={classes.pageOverlay} data-testid="page-loader">
          <SkeletonBlock height="100%" />
        </div>
      )}

      {imageLoadingState === "error" && (
        <div className={classes.pageOverlay}>
          <p>Error loading page</p>
        </div>
      )}

      {/* The PDF image. */}
      {imageProps.src && (
        <img
          {...imageProps}
          className={cn(
            imageProps.className,
            classes.pageImage,
            !isPageReady && classes.pageImageHidden,
          )}
          draggable={false}
          alt=""
        />
      )}
    </>
  );
};
