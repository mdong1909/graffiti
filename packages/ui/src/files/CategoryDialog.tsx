import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Stack, TextInput, Textarea, Switch } from "@mantine/core";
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
  aliases?: readonly string[];
  filingRules?: readonly string[];
  rulesEnabled?: boolean;
};

export type CategoryDraft = Omit<Category, "id" | "aliases" | "filingRules"> & {
  aliases?: string[];
  filingRules?: string[];
};

const MAX_NAME = 60;
const MAX_DESCRIPTION = 500;

type CategoryDialogProps = {
  /** The one being changed. Leave it out for a new one. */
  category?: Category;
  initialName?: string;
  canManageRules?: boolean;
  /** Resolves to why it wasn't saved, or nothing when it was, and then the dialog closes. */
  onSave: (draft: CategoryDraft) => Promise<PendingActionOutcome>;
  onClose: () => void;
};

/** Names a category and says which files belong in it. */
export const CategoryDialog = ({
  category,
  initialName = "",
  canManageRules = false,
  onSave,
  onClose,
}: CategoryDialogProps) => {
  const [name, setName] = useState(category?.name ?? initialName);
  const [description, setDescription] = useState(category?.description ?? "");
  const [synonyms, setSynonyms] = useState(category?.aliases?.join(", ") ?? "");
  const aliases = [
    ...new Set(
      synonyms
        .split(",")
        .map((term) => term.trim())
        .filter(Boolean),
    ),
  ];
  const badAliases = aliases.length > 12 || aliases.some((term) => term.length > 60);
  const [rules, setRules] = useState(category?.filingRules?.join("\n") ?? "");
  const [rulesEnabled, setEnabled] = useState(category?.rulesEnabled ?? true);
  const filingRules = [
    ...new Set(
      rules
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ];
  const invalid = filingRules.length > 8 || filingRules.some((line) => line.length > 240);
  const draft = {
    aliases,
    name: name.trim(),
    description: description.trim(),
    ...(canManageRules && { filingRules, rulesEnabled }),
  };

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
      title={category ? "Edit tag" : "New tag"}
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
              invalid ||
              badAliases ||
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
          <TextInput
            label="Search aliases"
            description="Separate other names for this tag with commas."
            placeholder="Elevator, passenger lift"
            value={synonyms}
            onChange={(event) => setSynonyms(event.currentTarget.value)}
            error={badAliases ? "Use up to 12 aliases of 60 characters each." : undefined}
          />
          <CountedTextarea
            label="What belongs in it"
            max={MAX_DESCRIPTION}
            value={description}
            onChange={setDescription}
          />
          {canManageRules && (
            <>
              {" "}
              <Textarea
                label="Filing rules"
                description="Describe one kind of document per line. A match adds this tag. Use content and layout only."
                placeholder="Inspection reports with a checklist of completed work"
                autosize
                minRows={2}
                maxRows={6}
                value={rules}
                onChange={(event) => setRules(event.currentTarget.value)}
                error={invalid ? "Use up to 8 rules of 240 characters each." : undefined}
              />
              <Switch
                label="Apply filing rules"
                description="Turn off to pause these rules without losing them."
                checked={rulesEnabled}
                onChange={(event) => setEnabled(event.currentTarget.checked)}
              />
            </>
          )}
        </Stack>
      </FormSection>
    </Dialog>
  );
};
