import { Button } from "@mantine/core";

import { SkeletonLines } from "../loading/Skeletons.tsx";
import { Notice } from "../Notice.tsx";

type FileDetailsWaitingProps = {
  /** They didn't load, so it offers another try. */
  hasFailed: boolean;
  onRetry: () => void;
};

/** In place of a file's details, in the panel it's open in, until they're in. */
export const FileDetailsWaiting = ({ hasFailed, onRetry }: FileDetailsWaitingProps) =>
  hasFailed ? (
    <Notice
      tone="danger"
      action={
        <Button variant="default" size="xs" onClick={onRetry}>
          Try again
        </Button>
      }
    >
      Couldn’t load the details
    </Notice>
  ) : (
    <SkeletonLines lines={5} height={12} gap={16} />
  );
