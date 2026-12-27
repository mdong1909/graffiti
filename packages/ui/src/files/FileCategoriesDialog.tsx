import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Checkbox, Group, Stack } from "@mantine/core";
import { PlusIcon, TagIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Badge } from "../Badge.tsx";
import { Dialog } from "../Dialog.tsx";
import { CountedTextarea } from "../forms/CountedTextarea.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { CategoryDialog } from "./CategoryDialog.tsx";
import type { Category, CategoryDraft } from "./CategoryDialog.tsx";

/** Ids of categories, only the ones that changed. */
export type FileCategoryChanges = {
  description?: string;
  editToken?: string;
  undoToken?: string;
  add: ReadonlyArray<string>;
  remove: ReadonlyArray<string>;
};

type FileCategoriesDialogProps = {
  fileName: string;
  description?: string | undefined;
  categories: ReadonlyArray<Category>;
  /** The names of the ones the file is in. */
  current: ReadonlyArray<string>;
  /** The names of the ones it may be in, left alone until explicitly accepted or dismissed. */
  unsure?: ReadonlyArray<string>;
  /** Each resolves to why it didn't work, or nothing when it did. */
  onSave: (changes: FileCategoryChanges) => Promise<PendingActionOutcome>;
  onCreate: (draft: CategoryDraft) => Promise<PendingActionOutcome>;
  onClose: () => void;
};

/** Picks what one file is about, and adds a tag when none fits. */
export const FileCategoriesDialog = ({
  fileName,
  description,
  categories,
  current,
  unsure = [],
  onSave,
  onCreate,
  onClose,
}: FileCategoriesDialogProps) => {
  // Held from when it opened, so one added to the file since isn't taken off again.
  const [initial] = useState({ current, unsure, description });
  const [summary, setSummary] = useState(description ?? "");
  const changed = initial.description !== undefined && summary !== initial.description;
  const [picked, setPicked] = useState(current);
  const [isCreating, setIsCreating] = useState(false);

  const save = usePendingAction(async () => {
    const add = categories.filter(
      ({ name }) => picked.includes(name) && !initial.current.includes(name),
    );
    const remove = categories.filter(
      ({ name }) => !picked.includes(name) && initial.current.includes(name),
    );

    const message =
      changed || add.length + remove.length > 0
        ? await onSave({
            ...(changed && { description: summary }),
            add: add.map(({ id }) => id),
            remove: remove.map(({ id }) => id),
          })
        : null;

    if (!message) {
      onClose();
    }

    return message;
  });

  return (
    <>
      <Dialog
        opened
        onClose={onClose}
        icon={TagIcon}
        title="Edit tags"
        description={fileName}
        error={save.error}
        footer={
          <>
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <LoadingButton type="submit" loading={save.pending} loadingLabel="Saving…">
              Save
            </LoadingButton>
          </>
        }
        onSubmit={(event) => {
          event.preventDefault();
          save.run();
        }}
      >
        <FormSection>
          {initial.description !== undefined && (
            <CountedTextarea
              label="File description"
              value={summary}
              onChange={setSummary}
              max={2000}
            />
          )}
          <Checkbox.Group aria-label="Tags" value={[...picked]} onChange={setPicked}>
            <Stack gap="sm">
              {categories.map(({ id, name, description }) => (
                <Checkbox
                  key={id}
                  value={name}
                  label={
                    initial.unsure.includes(name) ? (
                      <Group gap={6}>
                        {name}
                        <Badge size="xs" tone="warning">
                          Suggested
                        </Badge>
                      </Group>
                    ) : (
                      name
                    )
                  }
                  description={description}
                />
              ))}
            </Stack>
          </Checkbox.Group>
          <Button
            mt="md"
            variant="subtle"
            color="gray"
            size="compact-sm"
            leftSection={<PlusIcon size={14} />}
            onClick={() => setIsCreating(true)}
          >
            New tag
          </Button>
        </FormSection>
      </Dialog>

      {isCreating && (
        <CategoryDialog
          onSave={async (draft) => {
            const message = await onCreate(draft);

            if (!message) {
              setPicked((names) => [...names, draft.name]);
            }

            return message;
          }}
          onClose={() => setIsCreating(false)}
        />
      )}
    </>
  );
};
