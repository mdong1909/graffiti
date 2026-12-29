import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Checkbox, Stack, Text, TextInput } from "@mantine/core";
import { FolderIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { Notice } from "../Notice.tsx";

type ProjectVendor = { id: string; name: string };

type ProjectDialogProps = {
  /** Null for a new one. */
  project: {
    name: string;
    isClosed: boolean;
    vendors: ReadonlyArray<ProjectVendor>;
    /** How many issues are in it, finished ones too. */
    issueCount: number;
  } | null;
  /** The ones that can be on it. */
  vendors: ReadonlyArray<ProjectVendor>;
  maxName: number;
  onSave: (changes: {
    name: string;
    addVendorIds: Array<string>;
    removeVendorIds: Array<string>;
    isClosed: boolean;
  }) => Promise<PendingActionOutcome>;
  onClose: () => void;
};

/** A project's name and the vendors on it, saying who starts or stops seeing its issues before it's saved. */
export const ProjectDialog = ({
  project,
  vendors,
  maxName,
  onSave,
  onClose,
}: ProjectDialogProps) => {
  // As it opened. The page behind refreshes, and a vendor that someone takes off meanwhile must not look newly added.
  const [current] = useState(project?.vendors ?? []);
  const [name, setName] = useState(project?.name ?? "");
  const [picked, setPicked] = useState<ReadonlyArray<string>>(current.map(({ id }) => id));
  const [isClosed, setIsClosed] = useState(project?.isClosed ?? false);

  const added = vendors.filter(
    ({ id }) => picked.includes(id) && !current.some((each) => each.id === id),
  );
  const removed = current.filter(({ id }) => !picked.includes(id));
  const issueCount = project?.issueCount ?? 0;

  const save = usePendingAction(async () => {
    if (name.trim() === "") {
      return "Give it a name.";
    }

    const problem = await onSave({
      name: name.trim(),
      addVendorIds: added.map(({ id }) => id),
      removeVendorIds: removed.map(({ id }) => id),
      isClosed,
    });

    if (!problem) {
      onClose();
    }

    return problem;
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={FolderIcon}
      title={project ? "Edit project" : "New project"}
      description="Everyone from its vendors sees every issue in it, with each other’s updates and files."
      error={save.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton type="submit" loading={save.pending} loadingLabel="Saving…">
            {project ? "Save" : "Create project"}
          </LoadingButton>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        save.run();
      }}
    >
      <FormSection>
        <TextInput
          label="Name"
          maxLength={maxName}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
      </FormSection>
      <FormSection title="Vendors">
        {vendors.length === 0 ? (
          <Text size="sm" c="dimmed">
            Invite a vendor’s people from its page first, and it can be added here.
          </Text>
        ) : (
          <Checkbox.Group value={[...picked]} onChange={setPicked}>
            <Stack gap="sm">
              {vendors.map(({ id, name: vendorName }) => (
                <Checkbox key={id} value={id} label={vendorName} />
              ))}
            </Stack>
          </Checkbox.Group>
        )}
        {added.length > 0 && issueCount > 0 && (
          <Notice tone="warning">
            {`${joinNames(added)} will see ${issueCount === 1 ? "the 1 issue" : `all ${issueCount} issues`} in it, with every earlier comment and file.`}
          </Notice>
        )}
        {removed.length > 0 && (
          <Notice tone="warning">
            {`${joinNames(removed)} will stop seeing its issues, except ones they opened or that are shared with them. Any they own go to whoever gets new issues.`}
          </Notice>
        )}
      </FormSection>
      {project && (
        <FormSection>
          <Checkbox
            label="Closed"
            description="No more issues can be put in it. Its vendors still see the ones that are."
            checked={isClosed}
            onChange={(event) => setIsClosed(event.currentTarget.checked)}
          />
        </FormSection>
      )}
    </Dialog>
  );
};

const LIST = new Intl.ListFormat("en-US");

const joinNames = (vendors: ReadonlyArray<ProjectVendor>) =>
  LIST.format(vendors.map(({ name }) => name));
