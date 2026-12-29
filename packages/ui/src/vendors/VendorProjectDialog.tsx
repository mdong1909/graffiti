import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { VendorProject } from "@graffiti/shared/vendors/vendor.ts";
import { Button, Radio, Stack, TextInput } from "@mantine/core";
import { FolderPlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { Notice } from "../Notice.tsx";
import { formatIssueCount } from "./issue-count.ts";

type VendorProjectDialogProps = {
  vendorName: string;
  /** The open ones it isn't on. */
  choices: ReadonlyArray<VendorProject>;
  maxName: number;
  /** Each resolves to why it didn't work, or nothing when it did. */
  onAdd: (projectId: string) => Promise<PendingActionOutcome>;
  onCreate: (name: string) => Promise<PendingActionOutcome>;
  onClose: () => void;
};

/** Puts a vendor on a project there is, or a new one, saying first what its people will see. */
export const VendorProjectDialog = ({
  vendorName,
  choices,
  maxName,
  onAdd,
  onCreate,
  onClose,
}: VendorProjectDialogProps) => {
  const [pickedId, setPickedId] = useState<string | null>(choices.length === 0 ? NEW : null);
  const [name, setName] = useState("");
  const picked = choices.find(({ id }) => id === pickedId);

  const add = usePendingAction(async () => {
    if (pickedId === NEW && name.trim() === "") {
      return "Give it a name.";
    }

    if (pickedId !== NEW && !picked) {
      return "Pick a project.";
    }

    const problem = await (picked ? onAdd(picked.id) : onCreate(name.trim()));

    if (!problem) {
      onClose();
    }

    return problem;
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={FolderPlusIcon}
      title={`Add ${vendorName} to a project`}
      description="Everyone from a project’s vendors sees every issue in it, with each other’s updates and files."
      error={add.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton type="submit" loading={add.pending} loadingLabel="Adding…">
            {pickedId === NEW ? "Create project" : "Add"}
          </LoadingButton>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        add.run();
      }}
    >
      {choices.length > 0 && (
        <FormSection>
          <Radio.Group aria-label="Project" value={pickedId} onChange={setPickedId}>
            <Stack gap="sm">
              {choices.map((project) => (
                <Radio
                  key={project.id}
                  value={project.id}
                  label={project.name}
                  description={formatIssueCount(project.issueCount)}
                />
              ))}
              <Radio value={NEW} label="A new project" />
            </Stack>
          </Radio.Group>
          {picked && picked.issueCount > 0 && (
            <Notice tone="warning">
              {`${vendorName} will see ${picked.issueCount === 1 ? "the 1 issue" : `all ${picked.issueCount} issues`} in it, with every earlier comment and file.`}
            </Notice>
          )}
        </FormSection>
      )}
      {pickedId === NEW && (
        <FormSection>
          <TextInput
            label="New project’s name"
            maxLength={maxName}
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
        </FormSection>
      )}
    </Dialog>
  );
};

const NEW = "new";
