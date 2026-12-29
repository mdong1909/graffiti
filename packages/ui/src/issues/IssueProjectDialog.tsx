import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Text } from "@mantine/core";
import { FolderIcon } from "@phosphor-icons/react";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { WhatTheySee } from "./WhatTheySee.tsx";

type IssueProjectDialogProps = {
  /** The project it goes into, or null to take it out of the one it's in. */
  projectName: string | null;
  /** The vendors who will start to see it. */
  gaining: ReadonlyArray<string>;
  /** The ones who will stop. */
  losing: ReadonlyArray<string>;
  /** The names of the files they will see. */
  fileNames: ReadonlyArray<string>;
  commentCount: number;
  /** Resolves to why it didn't work, or nothing when it did. */
  onMove: () => Promise<PendingActionOutcome>;
  onClose: () => void;
};

/** Who starts and stops seeing an issue as it goes into a project or comes out, to check before it does. */
export const IssueProjectDialog = ({
  projectName,
  gaining,
  losing,
  fileNames,
  commentCount,
  onMove,
  onClose,
}: IssueProjectDialogProps) => {
  const move = usePendingAction(async () => {
    const problem = await onMove();

    if (!problem) {
      onClose();
    }

    return problem;
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      size="xs"
      icon={FolderIcon}
      title={projectName === null ? "Take it out of its project?" : `Move to ${projectName}?`}
      error={move.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton loading={move.pending} loadingLabel="Moving…" onClick={() => move.run()}>
            {projectName === null ? "Take out" : "Move"}
          </LoadingButton>
        </>
      }
    >
      {gaining.length > 0 && (
        <WhatTheySee
          who={`People from ${LIST.format(gaining)}`}
          commentCount={commentCount}
          fileNames={fileNames}
        />
      )}
      {losing.length > 0 && (
        <FormSection>
          <Text size="sm">
            {`${LIST.format(losing)} won’t see this issue or its files any more, except files they uploaded. If one of them owns it, it goes to whoever gets new issues.`}
          </Text>
        </FormSection>
      )}
      {gaining.length === 0 && losing.length === 0 && (
        <FormSection>
          <Text size="sm">The same people will see it as now.</Text>
        </FormSection>
      )}
    </Dialog>
  );
};

const LIST = new Intl.ListFormat("en-US");
