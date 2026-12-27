import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { tagKey, tagTerms } from "@graffiti/shared/tags/vocabulary.ts";
import { ActionIcon, Button, Group, Stack, Text, TextInput } from "@mantine/core";
import { CaretDownIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { useState, useEffect } from "react";

import { CategoryDialog } from "./CategoryDialog.tsx";
import type { Category, CategoryDraft } from "./CategoryDialog.tsx";
import type { FileCategoryChanges } from "./FileCategoriesDialog.tsx";

type Props = {
  categories: ReadonlyArray<Category>;
  current: ReadonlyArray<string>;
  suggested: ReadonlyArray<string>;
  onSave: (change: FileCategoryChanges) => Promise<PendingActionOutcome>;
  onCreate: (draft: CategoryDraft) => Promise<PendingActionOutcome>;
};

export const InlineFileTags = ({ categories, current, suggested, onSave, onCreate }: Props) => {
  const [replace, setReplace] = useState<Category | null>();
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<string>();
  const [undo, setUndo] = useState<string>();
  const open = (tag: Category | null | undefined) => {
    setQuery("");
    setReplace(tag);
  };
  const save = usePendingAction(async (change: FileCategoryChanges) => {
    const editToken = change.undoToken ? undefined : crypto.randomUUID();
    const error = await onSave({ ...change, ...(editToken && { editToken }) });
    if (!error) {
      setUndo(editToken);
      open(undefined);
    }
    return error;
  });
  const pick = (tag: Category) => save.run({ add: [tag.id], remove: replace ? [replace.id] : [] });
  useEffect(() => {
    const found = created && categories.find((tag) => tag.name === created);
    if (found) {
      setCreated(undefined);
      save.run({ add: [found.id], remove: replace ? [replace.id] : [] });
    }
  }, [categories, created, replace, save.run]);
  const remove = (tag: Category) => save.run({ add: [], remove: [tag.id] });
  const options = categories
    .filter(
      (tag) =>
        !current.includes(tag.name) &&
        tagTerms(tag).some((term) => tagKey(term).includes(tagKey(query))),
    )
    .sort((a, b) => {
      const rank = (tag: Category) =>
        tagTerms(tag).some((t) => tagKey(t) === tagKey(query))
          ? 2
          : Number(suggested.includes(tag.name));
      return rank(b) - rank(a);
    });
  const renderTag = (name: string, idea: boolean) => {
    const tag = categories.find((t) => t.name === name);
    if (!tag) {
      return (
        <Text size="sm" key={name}>
          {name}
        </Text>
      );
    }
    return (
      <Button.Group key={tag.id}>
        <Button
          size="compact-sm"
          variant={idea ? "default" : "light"}
          disabled={save.pending}
          aria-label={(idea ? "Accept " : "Replace ") + name}
          onClick={() => (idea ? save.run({ add: [tag.id], remove: [] }) : open(tag))}
          rightSection={idea ? <PlusIcon size={14} /> : <CaretDownIcon size={14} />}
        >
          {name}
        </Button>
        <ActionIcon
          size="sm"
          variant={idea ? "default" : "light"}
          disabled={save.pending}
          aria-label={(idea ? "Dismiss " : "Remove ") + name}
          onClick={() => remove(tag)}
        >
          <XIcon size={14} />
        </ActionIcon>
      </Button.Group>
    );
  };
  return (
    <Stack gap="xs">
      <Group gap={6}>
        {current.map((name) => renderTag(name, false))}
        <Button
          size="compact-sm"
          variant="subtle"
          disabled={save.pending}
          onClick={() => open(null)}
          leftSection={<PlusIcon size={14} />}
        >
          Add tag
        </Button>
      </Group>
      {creating && (
        <CategoryDialog
          initialName={query.trim().slice(0, 60)}
          onClose={() => setCreating(false)}
          onSave={async (draft) => {
            const error = await onCreate(draft);
            if (!error) {
              setCreated(draft.name);
            }
            return error;
          }}
        />
      )}
      {replace !== undefined && (
        <Stack
          gap={6}
          data-handles-escape
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.nativeEvent.isComposing) {
              event.stopPropagation();
              open(undefined);
            }
          }}
        >
          <TextInput
            autoFocus
            label={replace ? "Replace " + replace.name : "Add tag"}
            placeholder="Type a tag or alias"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && options[0]) {
                e.preventDefault();
                pick(options[0]);
              }
            }}
          />
          <Group gap={6}>
            {options.slice(0, 8).map((tag) => (
              <Button
                key={tag.id}
                disabled={save.pending}
                size="compact-sm"
                variant="default"
                onClick={() => pick(tag)}
              >
                {tag.name}
              </Button>
            ))}
          </Group>
          <Group gap={6}>
            <Button
              size="compact-sm"
              variant="subtle"
              disabled={save.pending}
              onClick={() => setCreating(true)}
            >
              New tag
            </Button>
            <Button size="compact-sm" variant="subtle" color="gray" onClick={() => open(undefined)}>
              Cancel
            </Button>
          </Group>
        </Stack>
      )}
      {suggested.length > 0 && replace === undefined && (
        <Stack gap={4}>
          <Text size="xs" c="dimmed">
            Suggested tags
          </Text>
          <Group gap={6}>{suggested.map((name) => renderTag(name, true))}</Group>
        </Stack>
      )}
      {undo && (
        <Group gap={6}>
          <Text size="xs">Tags updated</Text>
          <Button
            size="compact-xs"
            variant="subtle"
            disabled={save.pending}
            onClick={() => save.run({ add: [], remove: [], undoToken: undo })}
          >
            Undo
          </Button>
        </Group>
      )}
      {save.error && (
        <Text size="xs" role="alert" c="red">
          {save.error}
        </Text>
      )}
    </Stack>
  );
};
