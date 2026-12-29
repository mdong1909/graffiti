import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { tagColorVars } from "@graffiti/shared/tags/colors.ts";
import { resolveTag, tagKey, tagTerms } from "@graffiti/shared/tags/vocabulary.ts";
import {
  Button,
  Group,
  Popover,
  ScrollArea,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
} from "@mantine/core";
import { MagnifyingGlassIcon, PlusIcon, TagIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { MAX_CATEGORY_NAME } from "./CategoryDialog.tsx";
import type { Category } from "./CategoryDialog.tsx";
import { SuggestedTag, TagChip } from "./TagChip.tsx";

import classes from "./FileTagRow.module.css";

/** Ids of tags, only the ones that changed. */
export type FileTagChanges = {
  /** Names this change, so it can be undone. */
  editToken?: string;
  /** Undoes the change with this token, and changes nothing else. */
  undoToken?: string;
  add: ReadonlyArray<string>;
  remove: ReadonlyArray<string>;
};

type FileTagRowProps = {
  /** Every tag there is. */
  categories: ReadonlyArray<Category>;
  /** The names of the ones the file has. */
  current: ReadonlyArray<string>;
  /** The names of the ones the AI isn't sure of, until someone accepts or dismisses them. */
  suggested: ReadonlyArray<string>;
  /** For someone who may change them. Each resolves to why it didn't work, or nothing when it did. */
  edit?:
    | {
        onSave: (changes: FileTagChanges) => Promise<PendingActionOutcome>;
        onCreate: (name: string) => Promise<PendingActionOutcome>;
      }
    | undefined;
};

/** An open file's tags after one icon for all of them, each with its ×, then the ones the AI suggests and a button to add another. */
export const FileTagRow = ({ categories, current, suggested, edit }: FileTagRowProps) => {
  const [undoToken, setUndoToken] = useState<string>();
  const [created, setCreated] = useState<string>();
  const create = usePendingAction(async (name: string) => {
    save.clearError();
    const error = await edit?.onCreate(name);

    if (!error) {
      setCreated(name);
    }

    return error;
  });
  const save = usePendingAction(async (changes: FileTagChanges) => {
    create.clearError();
    const editToken = changes.undoToken ? undefined : crypto.randomUUID();
    const error = await edit?.onSave({ ...changes, ...(editToken && { editToken }) });

    if (!error) {
      setUndoToken(editToken);
    }

    return error;
  });
  const { run } = save;

  // A new tag has an id only once the list is read again.
  useEffect(() => {
    const found = created && categories.find(({ name }) => name === created);

    if (found) {
      setCreated(undefined);
      run({ add: [found.id], remove: [] });
    }
  }, [categories, created, run]);

  const isBusy = save.pending || create.pending || created !== undefined;
  const error = save.error ?? create.error;
  const arriving = [
    create.running?.[0] ?? created,
    ...categories.filter(({ id }) => save.running?.[0].add.includes(id)).map(({ name }) => name),
  ].filter((name) => name !== undefined && !current.includes(name) && !suggested.includes(name));
  const known = new Map(categories.map((tag) => [tag.name, tag]));
  const add = (id: string) => run({ add: [id], remove: [] });
  const remove = (id: string) => run({ add: [], remove: [id] });

  const renderTag = (name: string) => {
    const tag = known.get(name);

    return (
      <TagChip
        key={name}
        name={name}
        color={tag?.color}
        isDisabled={isBusy}
        onRemove={edit && tag && (() => remove(tag.id))}
      />
    );
  };

  const renderSuggestion = (name: string) => {
    const tag = known.get(name);

    return (
      <SuggestedTag
        key={name}
        name={name}
        color={tag?.color}
        isDisabled={isBusy}
        answer={edit && tag && { onAccept: () => add(tag.id), onDismiss: () => remove(tag.id) }}
      />
    );
  };

  return (
    <Stack gap={4}>
      <TagLine>
        {current.map(renderTag)}
        {suggested.map(renderSuggestion)}
        {arriving.map(
          (name) =>
            name && <TagChip key={name} name={name} color={known.get(name)?.color} isPending />,
        )}
        {!edit && current.length + suggested.length === 0 && (
          <Text size="sm" c="dimmed">
            No tags
          </Text>
        )}
        {edit && (
          <AddTag
            categories={categories}
            current={current}
            suggested={suggested}
            isDisabled={isBusy}
            onAdd={add}
            onCreate={create.run}
          />
        )}
        {undoToken && (
          <Button
            size="compact-xs"
            variant="subtle"
            disabled={isBusy}
            onClick={() => run({ add: [], remove: [], undoToken })}
          >
            Undo
          </Button>
        )}
      </TagLine>
      {error && (
        <Text size="xs" role="alert" c="red">
          {error}
        </Text>
      )}
    </Stack>
  );
};

/** The row while the file's tags aren't known yet, so what's under it doesn't move once they are. */
export const FileTagRowWaiting = () => <TagLine>{null}</TagLine>;

const TagLine = ({ children }: { children: ReactNode }) => (
  <div className={classes.row} role="group" aria-label="Tags">
    <span className={classes.lead}>
      <TagIcon size={16} />
    </span>
    <Group gap={6} miw={0}>
      {children}
    </Group>
  </div>
);

type AddTagProps = {
  categories: ReadonlyArray<Category>;
  current: ReadonlyArray<string>;
  suggested: ReadonlyArray<string>;
  isDisabled: boolean;
  onAdd: (id: string) => void;
  onCreate: (name: string) => void;
};

const AddTag = ({ categories, current, suggested, isDisabled, onAdd, onCreate }: AddTagProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const found = findTags(
    categories.filter(({ name }) => !current.includes(name)),
    suggested,
    query,
  );
  const newName = query.trim();
  const canCreate = newName !== "" && !resolveTag(categories, newName);

  const setOpen = (open: boolean) => {
    setIsOpen(open);
    setQuery("");
  };

  const pick = (id: string) => {
    setOpen(false);
    onAdd(id);
  };

  const create = () => {
    setOpen(false);
    onCreate(newName);
  };

  return (
    <Popover opened={isOpen} onChange={setOpen} position="bottom-start" width={240} trapFocus>
      <Popover.Target>
        <UnstyledButton
          className={classes.add}
          aria-label="Add tag"
          disabled={isDisabled}
          onClick={() => setOpen(!isOpen)}
        >
          <PlusIcon size={14} />
          <span className={classes.addLabel}>Add tag</span>
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown p={8} data-handles-escape>
        <Stack gap={6}>
          <TextInput
            size="xs"
            data-autofocus
            aria-label="Find a tag"
            placeholder="Find or create a tag"
            maxLength={MAX_CATEGORY_NAME}
            leftSection={<MagnifyingGlassIcon size={14} />}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) {
                return;
              }

              event.preventDefault();

              if (found[0]) {
                pick(found[0].id);
              } else if (canCreate) {
                create();
              }
            }}
          />
          <ScrollArea.Autosize mah={220}>
            {found.map(({ id, name, color }) => (
              <Button
                key={id}
                fullWidth
                justify="flex-start"
                variant="subtle"
                color="gray"
                size="compact-sm"
                leftSection={
                  <TagIcon size={14} weight="fill" color={tagColorVars(color)["--tool-color"]} />
                }
                onClick={() => pick(id)}
              >
                {name}
              </Button>
            ))}
            {found.length === 0 && !canCreate && (
              <Text size="xs" c="dimmed" p={6}>
                {newName === "" ? "No more tags" : "The file has this tag"}
              </Text>
            )}
          </ScrollArea.Autosize>
          {canCreate && (
            <Button
              fullWidth
              justify="flex-start"
              variant="subtle"
              size="compact-sm"
              leftSection={<PlusIcon size={14} />}
              onClick={create}
            >
              Create “{newName}”
            </Button>
          )}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
};

/** The tags with a name or alias like what's typed: one that's exactly it first, then the ones the AI suggests. */
export const findTags = (
  tags: ReadonlyArray<Category>,
  suggested: ReadonlyArray<string>,
  query: string,
) => {
  const key = tagKey(query);
  const rank = (tag: Category) => {
    if (key !== "" && tagTerms(tag).some((term) => tagKey(term) === key)) {
      return 2;
    }

    return suggested.includes(tag.name) ? 1 : 0;
  };

  return tags
    .filter((tag) => tagTerms(tag).some((term) => tagKey(term).includes(key)))
    .sort((a, b) => rank(b) - rank(a));
};
