import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { VendorProject } from "@graffiti/shared/vendors/vendor.ts";
import { Button, Group, Select, Text, TextInput } from "@mantine/core";
import type { OptionsFilter } from "@mantine/core";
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
  const [search, setSearch] = useState("");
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
          <Select
            label="Project"
            placeholder="Search projects"
            searchable
            data={[
              ...choices.map((project) => ({ value: project.id, label: project.name })),
              { value: NEW, label: "New project…" },
            ]}
            filter={keepNewProject}
            renderOption={({ option }) => {
              const project = choices.find(({ id }) => id === option.value);

              return (
                <Group justify="space-between" wrap="nowrap" flex={1}>
                  <Text size="sm" truncate>
                    {option.label}
                  </Text>
                  {project && (
                    <Text size="xs" c="dimmed" flex="none">
                      {formatIssueCount(project.issueCount)}
                    </Text>
                  )}
                </Group>
              );
            }}
            value={pickedId}
            onSearchChange={setSearch}
            onChange={(id) => {
              setPickedId(id);

              // What was searched for and not found is most likely its name.
              if (id === NEW && !choices.some((project) => project.name === search)) {
                setName(search.trim().slice(0, maxName));
              }
            }}
          />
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

const MAX_SHOWN = 50;

/** Narrows the projects to what's typed, and offers a new one whatever that is. */
const keepNewProject: OptionsFilter = ({ options, search }) => {
  const isNew = (option: (typeof options)[number]) => "value" in option && option.value === NEW;

  const typed = search.trim().toLowerCase();
  const matches = options.filter(
    (option) => !isNew(option) && "label" in option && option.label.toLowerCase().includes(typed),
  );

  return [...matches.slice(0, MAX_SHOWN), ...options.filter(isNew)];
};
