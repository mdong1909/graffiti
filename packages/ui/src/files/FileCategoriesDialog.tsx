import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Checkbox, Group, Stack } from "@mantine/core";
import { PlusIcon, TagIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Badge } from "../Badge.tsx";
import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { CategoryDialog } from "./CategoryDialog.tsx";
import type { Category, CategoryDraft } from "./CategoryDialog.tsx";

/** Ids of categories, only the ones that changed. */
export type FileCategoryChanges = {
  add: ReadonlyArray<string>;
  remove: ReadonlyArray<string>;
};

type FileCategoriesDialogProps = {
  fileName: string;
  categories: ReadonlyArray<Category>;
  /** The names of the ones the file is in. */
  current: ReadonlyArray<string>;
  /** The names of the ones it may be in, which saving settles. */
  unsure?: ReadonlyArray<string>;
  /** Each resolves to why it didn't work, or nothing when it did. */
  onSave: (changes: FileCategoryChanges) => Promise<PendingActionOutcome>;
  onCreate: (draft: CategoryDraft) => Promise<PendingActionOutcome>;
  onClose: () => void;
};

/** Picks what one file is about, and adds a category when none fits. */
export const FileCategoriesDialog = ({
  fileName,
  categories,
  current,
  unsure = [],
  onSave,
  onCreate,
  onClose,
}: FileCategoriesDialogProps) => {
  // Held from when it opened, so one added to the file since isn't taken off again.
  const [initial] = useState({ current, unsure });
  const [picked, setPicked] = useState(current);
  const [isCreating, setIsCreating] = useState(false);

  const save = usePendingAction(async () => {
    const add = categories.filter(
      ({ name }) => picked.includes(name) && !initial.current.includes(name),
    );
    const remove = categories.filter(
      ({ name }) =>
        !picked.includes(name) && (initial.current.includes(name) || initial.unsure.includes(name)),
    );

    const message =
      add.length + remove.length > 0
        ? await onSave({ add: add.map(({ id }) => id), remove: remove.map(({ id }) => id) })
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
        title="Edit categories"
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
          <Checkbox.Group aria-label="Categories" value={[...picked]} onChange={setPicked}>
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
                          Not sure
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
            New category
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
