import { SkeletonBlock } from "@graffiti/ui/loading/Skeletons";
import { clsx } from "clsx";

import type { ImageLoadingState } from "./envelope-render-provider";

import classes from "./pdf-viewer.module.css";

type PdfViewerPageImageProps = {
  imageLoadingState: ImageLoadingState;

  /** Stands in for the page until it is drawn. */
  picture?: string;

  imageProps: React.ImgHTMLAttributes<HTMLImageElement> & { alt: ""; "data-page-number": number };
};

export const PdfViewerPageImage = ({
  imageLoadingState,
  imageProps,
  picture,
}: PdfViewerPageImageProps) => {
  return (
    <>
      {/* Loading State */}
      {imageLoadingState === "loading" && (
        <div className={classes.pageOverlay} data-testid="page-loader">
          {picture ? (
            <img src={picture} alt="" className={classes.pagePicture} data-first-page-picture />
          ) : (
            <SkeletonBlock height="100%" />
          )}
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
