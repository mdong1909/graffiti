import { Button } from "@mantine/core";
import type { ReactNode } from "react";

import { Badge } from "./Badge.tsx";
import { LoadingButton } from "./LoadingButton.tsx";

/**
 * In place of the status of something that saves by itself, while a change of it couldn't be saved: that it isn't,
 * why in the badge's tip, and a button to try again. Without `onTryAgain` it can't be saved any more, and the button
 * loads what's stored.
 */
export const UnsavedStatus = ({
  why,
  isSaving = false,
  onTryAgain,
}: {
  why: ReactNode;
  isSaving?: boolean;
  onTryAgain?: (() => void) | undefined;
}) => (
  <>
    <Badge tone="danger" tip={why}>
      Changes not saved
    </Badge>
    {onTryAgain ? (
      <LoadingButton
        variant="default"
        size="compact-xs"
        loading={isSaving}
        loadingLabel="Saving…"
        onClick={onTryAgain}
      >
        Try again
      </LoadingButton>
    ) : (
      <Button variant="default" size="compact-xs" onClick={() => window.location.reload()}>
        Reload
      </Button>
    )}
  </>
);
