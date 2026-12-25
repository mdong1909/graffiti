import { UPLOAD_ACCEPT } from "@graffiti/shared/files/file-types.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { EstateWordmark } from "@graffiti/ui/EstateWordmark";
import type { Category } from "@graffiti/ui/files/CategoryDialog";
import { FilePile, FilePiles } from "@graffiti/ui/files/FilePiles";
import { FileTile, FileTiles } from "@graffiti/ui/files/FileTile";
import { FilterButtons } from "@graffiti/ui/FilterButtons";
import {
  ActionIcon,
  Box,
  Button,
  CloseButton,
  FileButton,
  Group,
  Stack,
  Text,
  VisuallyHidden,
} from "@mantine/core";
import { FolderIcon, MagnifyingGlassIcon, TagIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { EstateFeed } from "../../feed/parts/estate-feed";
import type { ExtraEvent } from "../../feed/parts/estate-feed";
import { ACTION_KINDS, getActionKind } from "./estate-files";
import type { ActionKind, EstateFile } from "./estate-files";
import { FILE_ACTIONS, FileMenu, getFileActions } from "./file-actions";
import type { FileAction } from "./file-actions";
import { FileState, getPicture, NeedState } from "./file-tile";
import { TrashButton } from "./trash";

import classes from "./files-view.module.css";

export type Place = "home" | "files";

type FilesViewProps = {
  /** Home shows only what needs something from you, over what happened. */
  place: Place;
  /** The newest first, or only what the search found, in every category. */
  files: ReadonlyArray<EstateFile>;
  categories: ReadonlyArray<Category>;
  /** The ones whose files are shown, or none for all. */
  picked: ReadonlyArray<Category>;
  onPickedChange: (ids: ReadonlyArray<string>) => void;
  /** What was searched for, or empty for every file. */
  searched: string;
  hasTrash: boolean;
  /** What a sketch adds to the activity on home. */
  feedExtra?: ReadonlyArray<ExtraEvent>;
  onOpen: (id: string) => void;
  onAction: (action: FileAction, files: ReadonlyArray<EstateFile>) => void;
  onUpload: (files: ReadonlyArray<File>) => void;
  onOpenTrash: () => void;
  onClearSearch: () => void;
};

/** Home: the wordmark, what needs something from you, then what happened. Or every file, or the ones a search found. */
export const FilesView = ({
  place,
  files: found,
  categories,
  picked,
  onPickedChange,
  searched,
  hasTrash,
  feedExtra,
  onOpen,
  onAction,
  onUpload,
  onOpenTrash,
  onClearSearch,
}: FilesViewProps) => {
  const [selectedIds, setSelectedIds] = useState<ReadonlyArray<string>>([]);
  const files = place === "home" ? found : filterByCategories(found, picked);
  const selected = files.filter(({ id }) => selectedIds.includes(id));

  const isSearch = searched !== "";
  const isHome = place === "home";
  const groups = isHome ? groupFiles(files) : [];
  const [openKind, setOpenKind] = useState<ActionKind | null>(null);
  const opened = groups.find(({ kind, files: held }) => kind === openKind && held.length > 1);

  const renderTile = (file: EstateFile, kind?: ActionKind) => (
    <FileTile
      key={file.id}
      name={file.name}
      picture={getPicture(file, kind ? 0.5 : 1)}
      about={kind ? <NeedState file={file} kind={kind} /> : <FileState file={file} />}
      size={kind ? "bare" : "short"}
      category={kind ? undefined : formatCategories(file)}
      selection={
        isHome
          ? {
              isSelected: selectedIds.includes(file.id),
              isSelecting: selected.length > 0,
              onChange: (isSelected) =>
                setSelectedIds((ids) =>
                  isSelected ? [...ids, file.id] : ids.filter((id) => id !== file.id),
                ),
            }
          : undefined
      }
      onOpen={() => onOpen(file.id)}
      menu={<FileMenu file={file} size="sm" onAction={(action) => onAction(action, [file])} />}
    />
  );

  const actions = isSearch ? (
    <Button variant="subtle" color="gray" size="compact-sm" ml="auto" onClick={onClearSearch}>
      Clear search
    </Button>
  ) : (
    <Group gap="xs" ml="auto">
      {hasTrash && <TrashButton isCompact onClick={onOpenTrash} />}
      <FileButton multiple accept={UPLOAD_ACCEPT} onChange={onUpload}>
        {(props) => (
          <>
            <Button
              {...props}
              visibleFrom="xs"
              size="compact-sm"
              leftSection={<UploadSimpleIcon size={14} />}
            >
              Upload
            </Button>
            <ActionIcon
              {...props}
              hiddenFrom="xs"
              size="lg"
              variant="filled"
              color="var(--mantine-primary-color-filled)"
              aria-label="Upload"
            >
              <UploadSimpleIcon size={18} />
            </ActionIcon>
          </>
        )}
      </FileButton>
    </Group>
  );

  return (
    <TilesPage>
      {isHome && <EstateWordmark />}

      <Stack gap="var(--graffiti-section-gap)">
        {groups.length > 0 && (
          <Stack component="section" aria-label="Waiting for you" gap="md">
            <FilePiles>
              {groups.map(({ kind, files: held }) => {
                const isPile = held.length > 1;

                return (
                  <FilePile
                    key={kind}
                    title={KIND_TITLES[kind]}
                    about={isPile ? `${held.length} files` : (held[0]?.name ?? "")}
                    pictures={held.slice(0, 3).map((file) => getPicture(file))}
                    isOpen={isPile ? opened?.kind === kind : undefined}
                    onClick={() => {
                      if (!isPile && held[0]) {
                        onOpen(held[0].id);

                        return;
                      }

                      setOpenKind(openKind === kind ? null : kind);
                    }}
                  />
                );
              })}
            </FilePiles>
            {opened && (
              <FileTiles size="bare">
                {opened.files.map((file) => renderTile(file, opened.kind))}
              </FileTiles>
            )}
          </Stack>
        )}

        {isHome ? (
          <Box component="section" aria-label="Activity" w="100%" maw={688} mx="auto">
            <EstateFeed extra={feedExtra} />
          </Box>
        ) : (
          <Stack gap="lg">
            <Group gap="xs">
              {isSearch ? (
                <Text component="h1" size="sm" c="dimmed">
                  {`${files.length} ${files.length === 1 ? "file" : "files"} for “${searched}”`}
                </Text>
              ) : (
                <VisuallyHidden component="h1">Files</VisuallyHidden>
              )}
              <FilterButtons
                filters={[
                  {
                    label: "Category",
                    icon: TagIcon,
                    options: categories.map((each) => ({
                      value: each.id,
                      label: each.name,
                      count: filterByCategories(found, [each]).length,
                    })),
                    value: picked.map(({ id }) => id),
                    onChange: onPickedChange,
                    isMultiple: true,
                  },
                ]}
              />
              {actions}
            </Group>
            {files.length > 0 ? (
              <FileTiles>{files.map((file) => renderTile(file))}</FileTiles>
            ) : (
              <EmptyNote icon={isSearch ? MagnifyingGlassIcon : FolderIcon} bordered>
                {getEmptyText(isSearch, picked.length > 0)}
              </EmptyNote>
            )}
          </Stack>
        )}
      </Stack>

      {selected.length > 0 && (
        <div className={classes.selection} role="group" aria-label="Actions for the picked files">
          <CloseButton size="sm" aria-label="Clear selection" onClick={() => setSelectedIds([])} />
          <Text size="sm" fw={500} aria-live="polite" className={classes.count}>
            {selected.length} selected
          </Text>
          {BULK_ACTIONS.map((action) => {
            const { label, icon: ActionGlyph } = FILE_ACTIONS[action];

            return (
              <Button
                key={action}
                size="compact-sm"
                variant="default"
                leftSection={<ActionGlyph size={14} />}
                disabled={!selected.every((file) => getFileActions(file).includes(action))}
                onClick={() => onAction(action, selected)}
              >
                {action === "cancel" ? "Cancel" : label}
              </Button>
            );
          })}
        </div>
      )}
    </TilesPage>
  );
};

const BULK_ACTIONS = ["download", "cancel", "delete"] as const;

const KIND_TITLES: Record<ActionKind, string> = {
  sign: "To sign",
  refused: "Refused",
  replace: "Signer left",
  category: "To check",
  ending: "Ending soon",
  draft: "Drafts",
};

const groupFiles = (files: ReadonlyArray<EstateFile>) =>
  ACTION_KINDS.flatMap((kind) => {
    const held = files.filter((file) => getActionKind(file) === kind);

    return held.length > 0 ? [{ kind, files: held }] : [];
  });

/** The files a place shows, in its order, for going from one to the next. */
export const getShownFiles = (
  files: ReadonlyArray<EstateFile>,
  place: Place,
  picked: ReadonlyArray<Category>,
) =>
  place === "home"
    ? groupFiles(files).flatMap((group) => group.files)
    : filterByCategories(files, picked);

const filterByCategories = (files: ReadonlyArray<EstateFile>, picked: ReadonlyArray<Category>) =>
  picked.length > 0
    ? files.filter((file) => picked.some(({ name }) => file.categories.includes(name)))
    : files;

const formatCategories = ({ categories, unsureCategories }: EstateFile) => {
  const names = [...categories, ...unsureCategories.map((name) => `${name}?`)];

  return names.length > 0 ? names.join(", ") : "No category";
};

const getEmptyText = (isSearch: boolean, isFiltered: boolean) => {
  if (isFiltered) {
    return isSearch ? "Nothing matches in these categories" : "No files in these categories";
  }

  return isSearch
    ? "Nothing matches. Try fewer words"
    : "No files yet. Drop a PDF or photo anywhere";
};
