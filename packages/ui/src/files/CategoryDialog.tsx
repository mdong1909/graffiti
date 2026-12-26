import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Stack, TextInput } from "@mantine/core";
import { TagIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { CountedTextarea } from "../forms/CountedTextarea.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";

/** What files can be about: its name, and which files belong in it. */
export type Category = {
  id: string;
  name: string;
  description: string;
};

export type CategoryDraft = Omit<Category, "id">;

const MAX_NAME = 60;
const MAX_DESCRIPTION = 500;

type CategoryDialogProps = {
  /** The one being changed. Leave it out for a new one. */
  category?: Category;
  /** Resolves to why it wasn't saved, or nothing when it was, and then the dialog closes. */
  onSave: (draft: CategoryDraft) => Promise<PendingActionOutcome>;
  onClose: () => void;
};

/** Names a category and says which files belong in it. */
export const CategoryDialog = ({ category, onSave, onClose }: CategoryDialogProps) => {
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const draft = { name: name.trim(), description: description.trim() };

  const save = usePendingAction(async () => {
    const message = await onSave(draft);

    if (!message) {
      onClose();
    }

    return message;
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={TagIcon}
      title={category ? "Edit category" : "New category"}
      error={save.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            type="submit"
            loading={save.pending}
            loadingLabel={category ? "Saving…" : "Creating…"}
            disabled={
              draft.name === "" ||
              draft.description === "" ||
              draft.description.length > MAX_DESCRIPTION
            }
          >
            {category ? "Save" : "Create"}
          </LoadingButton>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        // React also sends this to the form of the dialog it was opened from.
        event.stopPropagation();
        save.run();
      }}
    >
      <FormSection>
        <Stack gap="md">
          <TextInput
            label="Name"
            maxLength={MAX_NAME}
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
          <CountedTextarea
            label="What belongs in it"
            max={MAX_DESCRIPTION}
            value={description}
            onChange={setDescription}
          />
        </Stack>
      </FormSection>
    </Dialog>
  );
};
