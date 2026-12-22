import { cn } from '@graffiti/ui/lib/utils';
import { SkeletonBlock } from '@graffiti/ui/primitives/skeletons';

import classes from './pdf-viewer.module.css';

export const PdfViewerLoadingState = () => {
  return (
    <div className={classes.state}>
      <SkeletonBlock height="100%" />
    </div>
  );
};

export const PdfViewerErrorState = () => {
  return (
    <div className={cn(classes.state, classes.errorState)}>
      <div className={classes.stateText}>
        <p>Something went wrong while loading the document.</p>
        <p className={classes.stateHint}>Please try again or contact our support.</p>
      </div>
    </div>
  );
};
