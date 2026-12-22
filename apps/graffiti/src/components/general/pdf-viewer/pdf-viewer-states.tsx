import { cn } from '@graffiti/ui/lib/utils';
import { Spinner } from '@graffiti/ui/primitives/spinner';

import classes from './pdf-viewer.module.css';

export const PdfViewerLoadingState = () => {
  return (
    <div className={cn(classes.state, classes.loadingState)}>
      <Spinner />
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
