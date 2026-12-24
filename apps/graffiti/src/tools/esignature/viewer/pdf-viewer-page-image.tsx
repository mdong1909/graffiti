import { SkeletonBlock } from "@graffiti/ui/loading/Skeletons";
import { clsx } from "clsx";

import type { ImageLoadingState } from "./envelope-render-provider";

import classes from "./pdf-viewer.module.css";

type PdfViewerPageImageProps = {
  imageLoadingState: ImageLoadingState;

  imageProps: React.ImgHTMLAttributes<HTMLImageElement> & { alt: ""; "data-page-number": number };
};

export const PdfViewerPageImage = ({ imageLoadingState, imageProps }: PdfViewerPageImageProps) => {
  return (
    <>
      {/* Loading State */}
      {imageLoadingState === "loading" && (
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
          className={clsx(
            imageProps.className,
            classes.pageImage,
            imageLoadingState !== "loaded" && classes.pageImageHidden,
          )}
          draggable={false}
          alt=""
        />
      )}
    </>
  );
};
