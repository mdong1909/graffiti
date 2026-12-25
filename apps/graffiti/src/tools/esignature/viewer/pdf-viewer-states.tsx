import { SkeletonBlock } from "@graffiti/ui/loading/Skeletons";
import { clsx } from "clsx";

import classes from "./pdf-viewer.module.css";

type PdfViewerLoadingStateProps = {
  /** The address of a picture of the first page. A grey block stands in for a PDF without one. */
  firstPagePicture?: string;
  zoom?: number;
  maxPageWidth?: number;
};

export const PdfViewerLoadingState = ({
  firstPagePicture,
  zoom = 1,
  maxPageWidth,
}: PdfViewerLoadingStateProps) => {
  if (firstPagePicture) {
    return (
      <div
        className={classes.page}
        style={{
          width: `calc(${maxPageWidth === undefined ? "100%" : `min(100%, ${maxPageWidth}px)`} * ${zoom})`,
          margin: "0 auto",
        }}
      >
        <img
          src={firstPagePicture}
          alt=""
          className={classes.pagePicture}
          data-first-page-picture
        />
      </div>
    );
  }

  return (
    <div className={classes.state}>
      <SkeletonBlock height="100%" />
    </div>
  );
};

export const PdfViewerErrorState = () => {
  return (
    <div className={clsx(classes.state, classes.errorState)}>
      <div className={classes.stateText}>
        <p>Something went wrong while loading the document.</p>
        <p className={classes.stateHint}>Please try again or contact our support.</p>
      </div>
    </div>
  );
};
