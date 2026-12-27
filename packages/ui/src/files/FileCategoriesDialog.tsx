import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Checkbox, Group, Select, Stack } from "@mantine/core";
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
  example?: string | null;
  ruleCategoryId?: string;
  add: ReadonlyArray<string>;
  remove: ReadonlyArray<string>;
};

type FileCategoriesDialogProps = {
  fileName: string;
  description?: string | undefined;
  learning?: { pattern: string | null; example: string | null };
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

/** Picks what one file is about, and adds a tag when none fits. */
export const FileCategoriesDialog = ({
  fileName,
  description,
  learning,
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

  const [remember, setRemember] = useState(Boolean(learning?.example));
  const [pattern, setPattern] = useState(learning?.example ?? learning?.pattern ?? "");
  const [ruleTarget, setRuleTarget] = useState<string | null>(null);
  // A tag whose rules are paused can't take another.
  const targets = categories.filter(
    ({ name, rulesEnabled }) => picked.includes(name) && rulesEnabled !== false,
  );
  const target = targets.find(({ id }) => id === ruleTarget);
  const invalid =
    remember &&
    (pattern.trim().length < 5 ||
      pattern.length > 240 ||
      (!picked.length && !initial.current.length && !initial.unsure.length && !learning?.example));
  const save = usePendingAction(async () => {
    const add = categories.filter(
      ({ name }) => picked.includes(name) && (remember || !initial.current.includes(name)),
    );
    const remove = categories.filter(
      ({ name }) =>
        !picked.includes(name) && (initial.current.includes(name) || initial.unsure.includes(name)),
    );

    const message =
      changed || add.length + remove.length > 0 || Boolean(learning?.example)
        ? await onSave({
            ...(changed && { description: summary }),
            ...(learning && { example: remember ? pattern.trim() : null }),
            ...(remember && target && { ruleCategoryId: target.id }),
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
            <LoadingButton
              disabled={invalid}
              type="submit"
              loading={save.pending}
              loadingLabel="Saving…"
            >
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
          <Checkbox.Group
            aria-label="Tags"
            value={[...picked]}
            onChange={(names) => {
              setPicked(names);
              // Ticking the tag again must not bring its rule back unseen.
              if (target && !names.includes(target.name)) {
                setRuleTarget(null);
              }
            }}
          >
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
            New tag
          </Button>
          {learning && (
            <Stack mt="md" gap="sm">
              <Checkbox
                checked={remember}
                onChange={(event) => {
                  setRemember(event.currentTarget.checked);
                  setRuleTarget(null);
                }}
                label="Remember this type of document"
                description="Use the tags you confirm or reject as examples for this estate. Leave off to save only this file."
              />
              {remember && (
                <>
                  <CountedTextarea
                    label="How to recognize similar documents"
                    max={240}
                    value={pattern}
                    onChange={setPattern}
                    error={
                      pattern.trim().length < 5
                        ? "Describe the content or layout without names, dates or amounts."
                        : undefined
                    }
                  />
                  {targets.length === 1 && (
                    <Checkbox
                      checked={target !== undefined}
                      onChange={(event) =>
                        setRuleTarget(event.currentTarget.checked ? targets[0].id : null)
                      }
                      label={"Always file matches under " + targets[0].name}
                      description={RULE_DESCRIPTION}
                    />
                  )}
                  {targets.length > 1 && (
                    <Select
                      label="Always file matches under"
                      description={RULE_DESCRIPTION}
                      placeholder="No tag"
                      clearable
                      data={targets.map(({ id, name }) => ({ value: id, label: name }))}
                      value={target?.id ?? null}
                      onChange={setRuleTarget}
                    />
                  )}
                </>
              )}
            </Stack>
          )}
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

const RULE_DESCRIPTION =
  "Adds a separate rule in Estate settings. You can edit or remove it there.";
